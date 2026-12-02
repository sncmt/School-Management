import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/attachment_list.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/notice_text.dart';
import '../../widgets/paged_list_view.dart';
import '../../widgets/ui.dart';
import 'family.dart';
import 'homework.dart';

/// All of a child's homework, the latest due first.
class HomeworkListScreen extends ConsumerWidget {
  const HomeworkListScreen({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final provider = homeworkListProvider(childId);
    final child = ref.watch(familyHomeProvider).value?.child(childId);

    return Scaffold(
      appBar: AppBar(title: PageTitle(t.homework, subtitle: child == null ? null : context.pick(child.nameEn, child.nameBn))),
      body: PagedListView<Homework>(
        value: ref.watch(provider),
        empty: t.noHomeworkYet,
        onRefresh: () => ref.refresh(provider.future),
        onLoadMore: () => ref.read(provider.notifier).loadMore(),
        onRetry: () => ref.invalidate(provider),
        itemBuilder: (context, hw) => HomeworkTile(childId: childId, homework: hw),
      ),
    );
  }
}

/// When it is due, as a pill: amber for today and tomorrow, grey further off; once the
/// teacher has checked it, the check instead.
Widget dueOrCheck(BuildContext context, Homework hw) {
  final t = AppLocalizations.of(context);
  final check = hw.check;
  if (check != null) return CheckChip(status: check.status);
  final today = DateUtils.dateOnly(DateTime.now());
  final days = DateTime.parse(hw.dueDate).difference(today).inDays;
  final soon = AttendanceStatus.late.color;
  return switch (days) {
    0 => Pill(t.dueToday, color: soon),
    1 => Pill(t.dueTomorrow, color: soon),
    < 0 => Pill(t.dueOn(context.day(hw.dueDate)), color: context.palette.muted),
    _ => Pill(t.dueInDays(context.number(days)), color: context.palette.muted),
  };
}

/// A homework: subject, title, due date and files, and where it stands.
class HomeworkTile extends StatelessWidget {
  const HomeworkTile({super.key, required this.childId, required this.homework, this.inCard = true});

  final String childId;
  final Homework homework;

  /// false inside another card (the child's page): a plain row.
  final bool inCard;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final hw = homework;
    final subject = context.pick(hw.subjectEn, hw.subjectBn);
    void open() => context.push('/child/$childId/homework/${hw.id}', extra: hw);

    if (!inCard) {
      return ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(hw.title),
        subtitle: Text('$subject · ${t.dueOn(context.day(hw.dueDate))}'),
        trailing: dueOrCheck(context, hw),
        onTap: open,
      );
    }

    final muted = context.palette.muted;
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: open,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(subject, style: TextStyle(color: context.school.brand, fontWeight: FontWeight.w700, fontSize: 13, letterSpacing: 0.2)),
                  ),
                  dueOrCheck(context, hw),
                ],
              ),
              const SizedBox(height: 6),
              Text(hw.title, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 6),
              DefaultTextStyle.merge(
                style: TextStyle(color: muted, fontSize: 13),
                child: IconTheme.merge(
                  data: IconThemeData(color: muted, size: 17),
                  child: Wrap(
                    spacing: 14,
                    runSpacing: 4,
                    children: [
                      Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.event_rounded), const SizedBox(width: 4), Text(context.weekdayDay(hw.dueDate))]),
                      if (hw.attachments.isNotEmpty)
                        Row(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.attach_file_rounded), const SizedBox(width: 2), Text(context.number(hw.attachments.length))]),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class CheckChip extends StatelessWidget {
  const CheckChip({super.key, required this.status});

  final CheckStatus status;

  @override
  Widget build(BuildContext context) => Pill(status.label(AppLocalizations.of(context)), color: status.color);
}

/// One homework: what to do, its files, and the teacher's check.
class HomeworkDetailScreen extends StatelessWidget {
  const HomeworkDetailScreen({super.key, required this.homework});

  /// Handed over by the list; null when the page was opened some other way.
  final Homework? homework;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final hw = homework;
    if (hw == null) return Scaffold(appBar: AppBar(), body: Center(child: Text(t.noHomeworkYet)));
    final check = hw.check;
    final instructions = hw.instructions;
    final fullMarks = hw.fullMarks;
    final muted = context.palette.muted;

    Widget fact(String label, Widget value) => Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Row(
            children: [
              SizedBox(width: 96, child: Text(label, style: TextStyle(color: muted))),
              Expanded(child: Align(alignment: Alignment.centerLeft, child: value)),
            ],
          ),
        );
    Widget label(String text) => Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Text(text.toUpperCase(), style: TextStyle(color: muted, fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 0.8)),
        );

    return Scaffold(
      appBar: AppBar(title: PageTitle(context.pick(hw.subjectEn, hw.subjectBn), subtitle: t.homework)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(hw.title, style: serif.copyWith(fontSize: 21, height: 1.25, color: Theme.of(context).colorScheme.onSurface)),
                  const SizedBox(height: 4),
                  fact(t.labelDue, Wrap(spacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
                    Text(context.weekdayDay(hw.dueDate), style: const TextStyle(fontWeight: FontWeight.w600)),
                    if (check == null) dueOrCheck(context, hw),
                  ])),
                  fact(t.labelGiven, Text(context.weekdayDay(hw.assignedOn), style: const TextStyle(fontWeight: FontWeight.w600))),
                  if (fullMarks != null) fact(t.labelFullMarks, Text(context.number(fullMarks), style: const TextStyle(fontWeight: FontWeight.w600))),
                ],
              ),
            ),
          ),
          if (instructions != null && instructions.trim().isNotEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [label(t.instructions), NoticeText(instructions)]),
              ),
            ),
          if (hw.attachments.isNotEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [label('${t.attachments} · ${context.number(hw.attachments.length)}'), AttachmentList(attachments: hw.attachments)],
                ),
              ),
            ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  label(t.teacherCheck),
                  if (check == null)
                    Text(t.notCheckedYet, style: TextStyle(color: muted))
                  else ...[
                    Row(
                      children: [
                        CheckChip(status: check.status),
                        if (check.marks != null) ...[
                          const SizedBox(width: 12),
                          Text(
                            fullMarks == null ? context.number(check.marks!) : '${context.number(check.marks!)} / ${context.number(fullMarks)}',
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                        ],
                      ],
                    ),
                    if (check.comment?.isNotEmpty ?? false) ...[
                      const SizedBox(height: 8),
                      Text('“${check.comment}”', style: const TextStyle(fontStyle: FontStyle.italic)),
                    ],
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
