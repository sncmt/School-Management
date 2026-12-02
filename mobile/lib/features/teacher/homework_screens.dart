import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attachment_list.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/notice_text.dart';
import '../../widgets/paged_list_view.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../guardian/homework.dart';
import 'homework_manage.dart';

String _dayKey(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

void _toast(BuildContext context, String text) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

String _errorText(BuildContext context, ApiException e) => e.isNetwork ? AppLocalizations.of(context).networkError : e.message;

/// Up to 5 files per homework (the server's limit).
const _maxFiles = 5;

/// A photo from the camera or the gallery; null when the teacher backs out.
Future<XFile?> _pickPhoto(BuildContext context) async {
  final t = AppLocalizations.of(context);
  final source = await showModalBottomSheet<ImageSource>(
    context: context,
    builder: (context) => SafeArea(
      child: Wrap(
        children: [
          ListTile(leading: const Icon(Icons.photo_camera_outlined), title: Text(t.camera), onTap: () => Navigator.pop(context, ImageSource.camera)),
          ListTile(leading: const Icon(Icons.photo_library_outlined), title: Text(t.gallery), onTap: () => Navigator.pop(context, ImageSource.gallery)),
        ],
      ),
    ),
  );
  if (source == null) return null;
  // the server shrinks it to 2000 px anyway: no need to send a 12 MP original
  return ImagePicker().pickImage(source: source, maxWidth: 2000, maxHeight: 2000, imageQuality: 85);
}

// ----------------------------------------------------------------------------- list

/// The teacher's homework, the latest due first, with how many were ticked.
class TeacherHomeworkListScreen extends ConsumerWidget {
  const TeacherHomeworkListScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: PageTitle(t.homework, subtitle: t.givenByYou)),
      floatingActionButton: FloatingActionButton.extended(
        icon: const Icon(Icons.add),
        label: Text(t.giveHomework),
        onPressed: () => context.push('/teacher/homework/new'),
      ),
      body: PagedListView<GivenHomework>(
        value: ref.watch(myHomeworkProvider),
        empty: t.noHomeworkYet,
        onRefresh: () => ref.refresh(myHomeworkProvider.future),
        onLoadMore: () => ref.read(myHomeworkProvider.notifier).loadMore(),
        onRetry: () => ref.invalidate(myHomeworkProvider),
        itemBuilder: (context, hw) => _GivenCard(homework: hw),
      ),
    );
  }
}

/// A homework given: section and subject, when it is due, its title, and how the checking
/// stands.
class _GivenCard extends StatelessWidget {
  const _GivenCard({required this.homework});

  final GivenHomework homework;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final hw = homework;
    final days = DateTime.parse(hw.dueDate).difference(DateUtils.dateOnly(DateTime.now())).inDays;
    final muted = context.palette.muted;
    final soon = AttendanceStatus.late.color;
    final checked = [CheckStatus.done, CheckStatus.late, CheckStatus.notDone].where((s) => (hw.checked[s] ?? 0) > 0).toList();

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: () => context.push('/teacher/homework/${hw.id}'),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${hw.sectionLabel} · ${context.pick(hw.subjectEn, hw.subjectBn)}',
                      style: TextStyle(color: context.school.brand, fontWeight: FontWeight.w700, fontSize: 13),
                    ),
                  ),
                  switch (days) {
                    0 => Pill(t.dueToday, color: soon),
                    1 => Pill(t.dueTomorrow, color: soon),
                    _ => Pill(t.dueOn(context.day(hw.dueDate)), color: muted),
                  },
                ],
              ),
              const SizedBox(height: 6),
              Text(hw.title, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              if (checked.isEmpty)
                Text(t.notCheckedYet, style: TextStyle(color: muted, fontSize: 13))
              else
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [for (final s in checked) Pill('${s.label(t)} · ${context.number(hw.checked[s]!)}', color: s.color)],
                ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------- give

/// Give homework: subject, sections, title, what to do, due date, optional full marks
/// and photos (a page of the book).
class GiveHomeworkScreen extends ConsumerStatefulWidget {
  const GiveHomeworkScreen({super.key});

  @override
  ConsumerState<GiveHomeworkScreen> createState() => _GiveHomeworkScreenState();
}

class _GiveHomeworkScreenState extends ConsumerState<GiveHomeworkScreen> {
  final _form = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _instructions = TextEditingController();
  final _fullMarks = TextEditingController();
  SubjectOption? _subject;
  final Set<String> _sectionIds = {};
  DateTime _due = DateUtils.dateOnly(DateTime.now()).add(const Duration(days: 1));
  final List<XFile> _photos = [];
  bool _saving = false;

  @override
  void dispose() {
    _title.dispose();
    _instructions.dispose();
    _fullMarks.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final t = AppLocalizations.of(context);
    if (!_form.currentState!.validate()) return;
    if (_sectionIds.isEmpty) return _toast(context, t.chooseSection);

    setState(() => _saving = true);
    final api = ref.read(apiClientProvider)!;
    try {
      final created = await api.post<Map<String, dynamic>>('/homework', body: {
        'classSubjectId': _subject!.classSubjectId,
        'sectionIds': _sectionIds.toList(),
        'title': _title.text.trim(),
        'instructions': _instructions.text.trim(),
        'dueDate': _dayKey(_due),
        'fullMarks': _fullMarks.text.trim().isEmpty ? null : num.parse(_fullMarks.text.trim()),
      });
      final id = created['id'] as String;
      // the homework exists now: a photo that fails to upload can be added again from its page
      for (final photo in _photos) {
        try {
          await api.upload<void>('/homework/$id/attachments', photo.path, fileName: photo.name);
        } on ApiException catch (e) {
          if (mounted) _toast(context, _errorText(context, e));
        }
      }
      if (!mounted) return;
      ref.invalidate(myHomeworkProvider);
      _toast(context, t.homeworkGiven);
      context.pushReplacement('/teacher/homework/$id');
    } on ApiException catch (e) {
      if (mounted) _toast(context, _errorText(context, e));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final options = ref.watch(homeworkOptionsProvider);

    final ready = options.value?.isNotEmpty ?? false;

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(icon: const Icon(Icons.close_rounded), tooltip: t.cancel, onPressed: () => context.pop()),
        title: PageTitle(t.giveHomework),
      ),
      bottomNavigationBar: ready
          ? ActionBar(
              child: FilledButton.icon(
                onPressed: _saving ? null : _submit,
                icon: _saving
                    ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2.5))
                    : const Icon(Icons.send_rounded),
                label: Text(t.giveHomework),
              ),
            )
          : null,
      body: AsyncBody(
        value: options,
        onRetry: () => ref.invalidate(homeworkOptionsProvider),
        builder: (subjects) {
          if (subjects.isEmpty) {
            return EmptyState(icon: Icons.menu_book_rounded, message: t.noSubjectsToTeach);
          }
          final subject = _subject;
          return Form(
            key: _form,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                DropdownButtonFormField<SubjectOption>(
                  initialValue: subject,
                  isExpanded: true,
                  decoration: InputDecoration(labelText: t.subjectLabel),
                  items: [
                    for (final s in subjects)
                      DropdownMenuItem(
                        value: s,
                        child: Text(
                          [s.className, context.pick(s.subjectEn, s.subjectBn), if (s.groupEn != null) context.pick(s.groupEn, s.groupBn)]
                              .join(' · '),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                  ],
                  validator: (v) => v == null ? t.required : null,
                  onChanged: (s) => setState(() {
                    _subject = s;
                    _sectionIds
                      ..clear()
                      // one section: nothing to choose
                      ..addAll(s != null && s.sections.length == 1 ? [s.sections.first.id] : const []);
                  }),
                ),
                if (subject != null && subject.sections.length > 1) ...[
                  const SizedBox(height: 16),
                  Text(t.sectionsLabel, style: Theme.of(context).textTheme.labelLarge),
                  Wrap(
                    spacing: 8,
                    children: [
                      for (final sec in subject.sections)
                        FilterChip(
                          label: Text(sec.sectionName ?? sec.className),
                          selected: _sectionIds.contains(sec.id),
                          onSelected: (on) => setState(() => on ? _sectionIds.add(sec.id) : _sectionIds.remove(sec.id)),
                        ),
                    ],
                  ),
                ],
                const SizedBox(height: 16),
                TextFormField(
                  controller: _title,
                  decoration: InputDecoration(labelText: t.titleLabel),
                  maxLength: 200,
                  validator: (v) => (v == null || v.trim().length < 2) ? t.required : null,
                ),
                TextFormField(
                  controller: _instructions,
                  decoration: InputDecoration(labelText: t.instructionsOptional, alignLabelWithHint: true),
                  minLines: 3,
                  maxLines: 8,
                  maxLength: 5000,
                ),
                const SizedBox(height: 8),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.event),
                  title: Text(t.dueDateLabel),
                  subtitle: Text(context.weekdayDay(_dayKey(_due))),
                  trailing: const Icon(Icons.edit_calendar_outlined),
                  onTap: () async {
                    final today = DateUtils.dateOnly(DateTime.now());
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _due,
                      firstDate: today,
                      lastDate: today.add(const Duration(days: 180)),
                    );
                    if (picked != null) setState(() => _due = picked);
                  },
                ),
                TextFormField(
                  controller: _fullMarks,
                  decoration: InputDecoration(labelText: t.fullMarksOptional),
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                  validator: (v) {
                    final text = v?.trim() ?? '';
                    if (text.isEmpty) return null;
                    final n = num.tryParse(text);
                    return n == null || n <= 0 || n > 1000 ? t.invalidNumber : null;
                  },
                ),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final (i, _) in _photos.indexed)
                      InputChip(
                        avatar: const Icon(Icons.image_outlined),
                        label: Text('${t.photo} ${context.number(i + 1)}'),
                        onDeleted: () => setState(() => _photos.removeAt(i)),
                      ),
                    if (_photos.length < _maxFiles)
                      ActionChip(
                        avatar: const Icon(Icons.add_a_photo_outlined),
                        label: Text(t.addPhoto),
                        onPressed: () async {
                          final photo = await _pickPhoto(context);
                          if (photo != null) setState(() => _photos.add(photo));
                        },
                      ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

// --------------------------------------------------------------------------- ticks

/// One homework for its teacher: what was given, then every student to tick.
class TeacherHomeworkScreen extends ConsumerStatefulWidget {
  const TeacherHomeworkScreen({super.key, required this.homeworkId});

  final String homeworkId;

  @override
  ConsumerState<TeacherHomeworkScreen> createState() => _TeacherHomeworkScreenState();
}

class _TeacherHomeworkScreenState extends ConsumerState<TeacherHomeworkScreen> {
  /// The ticks as the teacher has them now, by enrollment; reset from each sheet that loads.
  Map<String, CheckStatus?> _status = {};
  final Map<String, TextEditingController> _marks = {};
  HomeworkSheet? _loaded;
  bool _busy = false;

  @override
  void dispose() {
    for (final c in _marks.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _reset(HomeworkSheet sheet) {
    _loaded = sheet;
    _status = {for (final s in sheet.students) s.enrollmentId: s.status};
    for (final s in sheet.students) {
      (_marks[s.enrollmentId] ??= TextEditingController()).text = s.marks == null ? '' : '${s.marks}';
    }
  }

  bool _graded(CheckStatus? s) => s == CheckStatus.done || s == CheckStatus.late;

  Future<void> _save(HomeworkSheet sheet) async {
    final t = AppLocalizations.of(context);
    final full = sheet.fullMarks;
    final checks = <Map<String, dynamic>>[];
    for (final s in sheet.students) {
      final status = _status[s.enrollmentId];
      final text = _marks[s.enrollmentId]!.text.trim();
      final marks = full != null && _graded(status) && text.isNotEmpty ? num.tryParse(text) : null;
      if (marks != null && marks > full!) return _toast(context, t.marksUpTo(context.number(full)));
      if (status == s.status && marks == (_graded(status) ? s.marks : null)) continue;
      checks.add({
        'enrollmentId': s.enrollmentId,
        'status': status == null ? null : checkCode(status),
        if (full != null) 'marks': marks,
      });
    }
    if (checks.isEmpty) return _toast(context, t.checksSaved);

    setState(() => _busy = true);
    try {
      await ref.read(apiClientProvider)!.put<void>('/homework/${sheet.id}/checks', body: {'checks': checks});
      if (!mounted) return;
      _toast(context, t.checksSaved);
      ref.invalidate(homeworkSheetProvider(widget.homeworkId));
      ref.invalidate(myHomeworkProvider);
    } on ApiException catch (e) {
      if (mounted) _toast(context, _errorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _addPhoto() async {
    final photo = await _pickPhoto(context);
    if (photo == null || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(apiClientProvider)!.upload<void>('/homework/${widget.homeworkId}/attachments', photo.path, fileName: photo.name);
      ref.invalidate(homeworkSheetProvider(widget.homeworkId));
    } on ApiException catch (e) {
      if (mounted) _toast(context, _errorText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete() async {
    final t = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(t.deleteHomeworkConfirm),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t.cancel)),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(t.delete)),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await ref.read(apiClientProvider)!.delete<void>('/homework/${widget.homeworkId}');
      ref.invalidate(myHomeworkProvider);
      if (mounted) context.pop();
    } on ApiException catch (e) {
      if (mounted) _toast(context, _errorText(context, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final value = ref.watch(homeworkSheetProvider(widget.homeworkId));
    final sheet = value.value;
    if (sheet != null && !identical(sheet, _loaded)) _reset(sheet);
    final canManage = sheet?.canManage ?? false;

    return Scaffold(
      appBar: AppBar(
        title: sheet == null
            ? PageTitle(t.homework)
            : PageTitle(sheet.sectionLabel, subtitle: '${context.pick(sheet.subjectEn, sheet.subjectBn)} · ${t.dueOn(context.day(sheet.dueDate))}'),
        actions: [
          if (canManage)
            IconButton(icon: const Icon(Icons.delete_outline_rounded), tooltip: t.deleteHomework, onPressed: _busy ? null : _delete),
          const SizedBox(width: 4),
        ],
      ),
      bottomNavigationBar: canManage && sheet!.students.isNotEmpty
          ? ActionBar(
              child: FilledButton.icon(
                icon: _busy
                    ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.check_rounded),
                label: Text(t.save),
                onPressed: _busy ? null : () => _save(sheet),
              ),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(homeworkSheetProvider(widget.homeworkId).future),
        child: AsyncBody(
          value: value,
          onRetry: () => ref.invalidate(homeworkSheetProvider(widget.homeworkId)),
          builder: (sheet) {
            final instructions = sheet.instructions;
            final full = sheet.fullMarks;
            final counts = {for (final s in CheckStatus.values) s: _status.values.where((v) => v == s).length};
            final unchecked = _status.values.where((v) => v == null).length;
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(sheet.title, style: Theme.of(context).textTheme.titleMedium),
                        if (full != null) Text(t.fullMarks(context.number(full)), style: TextStyle(color: context.palette.muted, fontSize: 13)),
                        const SizedBox(height: 4),
                        Text(
                          [
                            for (final s in [CheckStatus.done, CheckStatus.late, CheckStatus.notDone])
                              if (counts[s]! > 0) '${s.label(t)} ${context.number(counts[s]!)}',
                            if (unchecked > 0) t.notCheckedCount(context.number(unchecked)),
                          ].join(' · '),
                          style: TextStyle(color: context.palette.muted, fontSize: 13),
                        ),
                        if (instructions != null && instructions.trim().isNotEmpty) ...[const Divider(height: 24), NoticeText(instructions)],
                        if (sheet.attachments.isNotEmpty) ...[const SizedBox(height: 8), AttachmentList(attachments: sheet.attachments)],
                        if (canManage && sheet.attachments.length < _maxFiles)
                          TextButton.icon(
                            icon: const Icon(Icons.add_a_photo_outlined),
                            label: Text(t.addPhoto),
                            onPressed: _busy ? null : _addPhoto,
                          ),
                      ],
                    ),
                  ),
                ),
                Row(
                  children: [
                    Expanded(child: SectionHeader(t.studentsCount(context.number(sheet.students.length)))),
                    if (canManage)
                      TextButton(
                        // everyone not ticked yet did it
                        onPressed: () => setState(() {
                          for (final id in _status.keys) {
                            _status[id] ??= CheckStatus.done;
                          }
                        }),
                        child: Text(t.markAllDone),
                      ),
                  ],
                ),
                Card(
                  child: Column(
                    children: [
                      for (final (i, s) in sheet.students.indexed) ...[
                        if (i > 0) const Divider(height: 1),
                        _TickRow(
                          student: s,
                          status: _status[s.enrollmentId],
                          marks: full == null ? null : _marks[s.enrollmentId],
                          enabled: canManage && !_busy,
                          // tapping the chosen tick again clears it
                          onChanged: (status) => setState(() => _status[s.enrollmentId] = _status[s.enrollmentId] == status ? null : status),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _TickRow extends StatelessWidget {
  const _TickRow({required this.student, required this.status, required this.marks, required this.enabled, required this.onChanged});

  final HomeworkStudent student;
  final CheckStatus? status;

  /// null for homework without marks.
  final TextEditingController? marks;
  final bool enabled;
  final ValueChanged<CheckStatus> onChanged;

  static const _icons = {
    CheckStatus.done: Icons.check,
    CheckStatus.late: Icons.schedule,
    CheckStatus.notDone: Icons.close,
    CheckStatus.excused: Icons.remove,
  };

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final graded = status == CheckStatus.done || status == CheckStatus.late;

    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 7, 10, 7),
      child: Row(
        children: [
          SizedBox(width: 30, child: Text(student.rollNumber ?? '-', style: TextStyle(fontWeight: FontWeight.w700, color: context.palette.muted))),
          Expanded(
            child: Text(context.pick(student.nameEn, student.nameBn),
                maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, height: 1.25)),
          ),
          if (marks != null)
            SizedBox(
              width: 52,
              child: TextField(
                controller: marks,
                enabled: enabled && graded,
                textAlign: TextAlign.center,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                decoration: InputDecoration(isDense: true, hintText: t.marksShort, contentPadding: const EdgeInsets.symmetric(vertical: 8)),
              ),
            ),
          for (final s in CheckStatus.values)
            Padding(
              padding: const EdgeInsets.only(left: 4),
              child: Tooltip(
                message: s.label(t),
                child: Material(
                  color: s == status ? s.color : Theme.of(context).colorScheme.surface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                    side: BorderSide(color: s == status ? s.color : context.palette.hairline),
                  ),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: enabled ? () => onChanged(s) : null,
                    child: SizedBox(
                      width: 38,
                      height: 38,
                      child: Icon(_icons[s], size: 19, color: s == status ? Colors.white : context.palette.muted),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
