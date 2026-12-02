import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import 'teacher.dart';

/// One class as a row of a card: its time, subject and section; today also whether it's a
/// substitution, or taken by someone else, or not held.
class ClassTile extends StatelessWidget {
  const ClassTile({super.key, required this.item});

  final TeacherClass item;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final off = !item.held || item.coveredByOther;
    final start = item.startTime;
    final end = item.endTime;

    final notes = [
      item.sectionLabel,
      if (item.coveredByOther) t.coveredBy(context.pick(item.coveredByEn, item.coveredByBn)),
    ];

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 14, 12),
      child: Row(
        children: [
          SizedBox(
            width: 58,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(start == null ? context.number(item.periodNumber) : context.clock(start),
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: off ? muted : null)),
                if (end != null) Text(context.clock(end), style: TextStyle(color: muted, fontSize: 12.5)),
              ],
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  context.pick(item.subjectEn, item.subjectBn),
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        color: off ? muted : null,
                        decoration: off ? TextDecoration.lineThrough : null,
                      ),
                ),
                Text(notes.join(' · '), style: TextStyle(color: muted, fontSize: 13)),
              ],
            ),
          ),
          if (!item.held)
            Pill(t.notHeld, color: muted)
          else if (item.isSubstitute)
            Pill(t.substituteClass, color: SchoolColors.goldDeep, icon: Icons.swap_horiz_rounded)
          else
            Text('P${context.number(item.periodNumber)}', style: TextStyle(color: muted, fontSize: 12)),
        ],
      ),
    );
  }
}

/// The teacher's whole week: a button per day that has classes (with how many), opening on
/// today, and that day's classes in one card.
class WeekScreen extends ConsumerStatefulWidget {
  const WeekScreen({super.key});

  @override
  ConsumerState<WeekScreen> createState() => _WeekScreenState();
}

class _WeekScreenState extends ConsumerState<WeekScreen> {
  int? _day;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final value = ref.watch(myWeekProvider);
    final week = value.value;
    final days = {for (final c in week ?? const <TeacherClass>[]) c.weekday}.toList()..sort();

    if (week == null || days.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: PageTitle(t.weeklyRoutine)),
        body: value.hasValue
            ? EmptyState(icon: Icons.calendar_view_week_rounded, message: t.noRoutine)
            : AsyncBody(value: value, onRetry: () => ref.invalidate(myWeekProvider), builder: (_) => const SizedBox()),
      );
    }

    final today = DateTime.now().weekday % 7;
    final day = _day ?? (days.contains(today) ? today : days.first);
    final classes = week.where((c) => c.weekday == day).toList()..sort((a, b) => (a.startTime ?? '').compareTo(b.startTime ?? ''));
    final ink = Theme.of(context).colorScheme.primary;
    final muted = context.palette.muted;

    return Scaffold(
      appBar: AppBar(title: PageTitle(t.weeklyRoutine, subtitle: t.classesAWeek(context.number(week.length)))),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(myWeekProvider.future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Row(
              children: [
                for (final d in days)
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: Material(
                        color: d == day ? ink : Theme.of(context).colorScheme.surface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(Radii.control),
                          side: BorderSide(color: d == day ? ink : context.palette.hairline),
                        ),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(Radii.control),
                          onTap: () => setState(() => _day = d),
                          child: SizedBox(
                            height: 54,
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(
                                  d == today ? t.today : context.weekdayName(d).characters.take(3).toString(),
                                  maxLines: 1,
                                  softWrap: false,
                                  overflow: TextOverflow.fade,
                                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: d == day ? Colors.white.withValues(alpha: 0.85) : muted),
                                ),
                                Text(
                                  context.number(week.where((c) => c.weekday == d).length),
                                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, height: 1.2, color: d == day ? Colors.white : null),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 12),
            Card(
              child: Column(
                children: [
                  for (final (i, c) in classes.indexed) ...[
                    if (i > 0) const Divider(height: 1),
                    ClassTile(item: c),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The sections whose roll call this teacher takes: their own class first, then (with the
/// permission) the others they teach. Each opens today's roll call.
class AttendanceSectionsScreen extends ConsumerWidget {
  const AttendanceSectionsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: PageTitle(t.takeAttendance, subtitle: '${t.today} · ${context.weekdayDay(_dayKey(DateTime.now()))}')),
      body: RefreshIndicator(
        onRefresh: () {
          ref.invalidate(rollCallAccessProvider);
          ref.invalidate(myWeekProvider);
          return ref.refresh(rollCallSectionsProvider.future);
        },
        child: AsyncBody(
          value: ref.watch(rollCallSectionsProvider),
          onRetry: () {
            ref.invalidate(rollCallAccessProvider);
            ref.invalidate(myWeekProvider);
          },
          builder: (sections) {
            if (sections.isEmpty) {
              return ListView(children: [EmptyState(icon: Icons.fact_check_outlined, message: t.noRollCallSections)]);
            }
            final own = [for (final (s, classTeacher) in sections) if (classTeacher) s];
            final others = [for (final (s, classTeacher) in sections) if (!classTeacher) s];
            final ink = Theme.of(context).colorScheme.primary;
            void open(SectionRef s) => context.push('/teacher/attendance/${s.id}', extra: s.label);

            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
              children: [
                if (own.isNotEmpty) ...[
                  SectionHeader(t.yourClass, padding: const EdgeInsets.fromLTRB(2, 4, 2, 8)),
                  for (final s in own)
                    Card(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(Radii.card),
                        side: BorderSide(color: ink.withValues(alpha: 0.25)),
                      ),
                      child: InkWell(
                        onTap: () => open(s),
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Row(
                            children: [
                              Container(
                                width: 48,
                                height: 48,
                                decoration: BoxDecoration(color: ink, borderRadius: BorderRadius.circular(Radii.control)),
                                child: Icon(Icons.star_rounded, color: Theme.of(context).colorScheme.onPrimary),
                              ),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(s.label, style: serif.copyWith(fontSize: 19, color: Theme.of(context).colorScheme.onSurface)),
                                    const SizedBox(height: 4),
                                    Pill(t.classTeacher, color: ink),
                                  ],
                                ),
                              ),
                              Icon(Icons.chevron_right_rounded, color: context.palette.muted),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],
                if (others.isNotEmpty) ...[
                  SectionHeader(own.isEmpty ? t.yourClasses : t.otherClasses),
                  Card(
                    child: Column(
                      children: [
                        for (final (i, s) in others.indexed) ...[
                          if (i > 0) const Divider(height: 1, indent: 68),
                          ListTile(
                            leading: const IconBadge(Icons.groups_rounded, size: 40),
                            title: Text(s.label),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: () => open(s),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

String _dayKey(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

/// A section's roll call: everyone starts present, the teacher marks the rest and saves.
class RollCallScreen extends ConsumerStatefulWidget {
  const RollCallScreen({super.key, required this.sectionId, this.label});

  final String sectionId;
  final String? label;

  @override
  ConsumerState<RollCallScreen> createState() => _RollCallScreenState();
}

class _RollCallScreenState extends ConsumerState<RollCallScreen> {
  DateTime _date = DateUtils.dateOnly(DateTime.now());

  /// The teacher's marks so far, by student; reset from each sheet that loads.
  Map<String, AttendanceStatus> _marks = {};
  RollCall? _loaded;
  bool _saving = false;

  (String, String) get _key => (widget.sectionId, _dayKey(_date));

  Future<void> _pickDate() async {
    final today = DateUtils.dateOnly(DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      // the server allows a week back (more with special permission)
      firstDate: today.subtract(const Duration(days: 30)),
      lastDate: today,
    );
    if (picked != null) setState(() => _date = picked);
  }

  Future<void> _save(RollCall sheet) async {
    final t = AppLocalizations.of(context);
    setState(() => _saving = true);
    try {
      await saveRollCall(ref.read(apiClientProvider)!, sheet: sheet, marks: _marks);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t.attendanceSaved)));
      ref.invalidate(rollCallProvider(_key));
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.isNetwork ? t.networkError : e.message)));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final value = ref.watch(rollCallProvider(_key));
    final sheet = value.value;

    // a freshly loaded sheet (another date, or after saving) starts the marks again
    if (sheet != null && !identical(sheet, _loaded)) {
      _loaded = sheet;
      _marks = {for (final s in sheet.students) s.studentId: s.status};
    }

    return Scaffold(
      appBar: AppBar(
        title: PageTitle(widget.label ?? t.takeAttendance, subtitle: t.rollCallOn(context.weekdayDay(_dayKey(_date)))),
        actions: [
          IconButton(icon: const Icon(Icons.calendar_month_rounded), tooltip: t.chooseDay, onPressed: _pickDate),
          const SizedBox(width: 4),
        ],
      ),
      body: AsyncBody(
        value: value,
        onRetry: () => ref.invalidate(rollCallProvider(_key)),
        builder: (sheet) {
          final counts = {for (final s in AttendanceStatus.values) s: 0};
          for (final m in _marks.values) {
            counts[m] = counts[m]! + 1;
          }
          final muted = context.palette.muted;
          return Column(
            children: [
              // the live counts, in a white band
              Container(
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surface,
                  border: Border.symmetric(horizontal: BorderSide(color: context.palette.hairline)),
                ),
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: StatRow(
                  center: true,
                  stats: [
                    for (final s in AttendanceStatus.values) (value: context.number(counts[s]!), label: s.label(t), color: s.color),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 2),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: !sheet.canTake && sheet.cannotTakeReason != null
                      ? Text(sheet.cannotTakeReason!, style: TextStyle(color: Theme.of(context).colorScheme.error, fontSize: 13))
                      : Text(sheet.taken ? t.attendanceAlreadyTaken : t.everyoneStartsPresent, style: TextStyle(color: muted, fontSize: 12.5)),
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 6, 16, 16),
                  children: [
                    Card(
                      child: Column(
                        children: [
                          for (final (i, s) in sheet.students.indexed) ...[
                            if (i > 0) const Divider(height: 1),
                            _StudentRow(
                              entry: s,
                              status: _marks[s.studentId] ?? s.status,
                              enabled: sheet.canTake && !_saving,
                              onChanged: (status) => setState(() => _marks[s.studentId] = status),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
      bottomNavigationBar: sheet != null && sheet.canTake
          ? ActionBar(
              child: FilledButton.icon(
                icon: _saving
                    ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.check_rounded),
                label: Text(t.saveAttendance),
                onPressed: _saving ? null : () => _save(sheet),
              ),
            )
          : null,
    );
  }
}

class _StudentRow extends StatelessWidget {
  const _StudentRow({required this.entry, required this.status, required this.enabled, required this.onChanged});

  final RollEntry entry;
  final AttendanceStatus status;
  final bool enabled;
  final ValueChanged<AttendanceStatus> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final checkIn = entry.checkInAt;
    final muted = context.palette.muted;

    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 7, 10, 7),
      child: Row(
        children: [
          SizedBox(
            width: 30,
            child: Text(entry.rollNumber == null ? '-' : context.number(int.tryParse(entry.rollNumber!) ?? 0),
                style: TextStyle(fontWeight: FontWeight.w700, color: muted)),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(context.pick(entry.nameEn, entry.nameBn), maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600, height: 1.25)),
                if (entry.fromDevice && checkIn != null) Text(t.checkedInAt(context.time(checkIn)), style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          ),
          // one tap per status: P / L / A / Leave
          for (final s in AttendanceStatus.values)
            Padding(
              padding: const EdgeInsets.only(left: 4),
              child: Semantics(
                button: true,
                selected: s == status,
                label: s.label(t),
                excludeSemantics: true,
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
                      width: 40,
                      height: 40,
                      child: Center(
                        child: Text(
                          s.shortLabel(t),
                          style: TextStyle(color: s == status ? Colors.white : muted, fontWeight: FontWeight.w700, fontSize: 13.5),
                        ),
                      ),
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
