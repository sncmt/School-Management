import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/school_logo.dart';
import '../../widgets/ui.dart';
import 'family.dart';
import 'routine.dart';

/// A child's week: a button per school day (with its number of classes), opening on today,
/// and the day's periods in one card, the one on now marked.
class RoutineScreen extends ConsumerStatefulWidget {
  const RoutineScreen({super.key, required this.childId});

  final String childId;

  @override
  ConsumerState<RoutineScreen> createState() => _RoutineScreenState();
}

class _RoutineScreenState extends ConsumerState<RoutineScreen> {
  /// The day picked; null = today (or the first school day).
  int? _day;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final child = ref.watch(familyHomeProvider).value?.child(widget.childId);
    final value = ref.watch(routineProvider(widget.childId));
    final routine = value.value;
    final days = routine?.schoolDays ?? const <int>[];
    final title = PageTitle(t.classRoutine, subtitle: child == null ? null : context.pick(child.nameEn, child.nameBn));

    // loading, failed, or nothing to show
    if (routine == null || days.isEmpty || routine.periods.isEmpty) {
      return Scaffold(
        appBar: AppBar(title: title),
        body: value.hasValue
            ? EmptyState(icon: Icons.calendar_view_week_rounded, message: t.noRoutine)
            : AsyncBody(value: value, onRetry: () => ref.invalidate(routineProvider(widget.childId)), builder: (_) => const SizedBox()),
      );
    }

    final today = DateTime.now().weekday % 7; // Dart: Monday 1 .. Sunday 7
    final day = _day ?? (days.contains(today) ? today : days.first);
    int classesOn(int d) => routine.periods.where((p) => !p.isBreak && routine.at(d, p.number) != null).length;

    return Scaffold(
      appBar: AppBar(title: title),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        children: [
          Row(
            children: [
              for (final d in days)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: _DayButton(
                      label: d == today ? t.today : context.weekdayName(d).characters.take(3).toString(),
                      count: context.number(classesOn(d)),
                      selected: d == day,
                      onTap: () => setState(() => _day = d),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          _Day(routine: routine, weekday: day, isToday: day == today),
        ],
      ),
    );
  }
}

class _DayButton extends StatelessWidget {
  const _DayButton({required this.label, required this.count, required this.selected, required this.onTap});

  final String label;
  final String count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final ink = Theme.of(context).colorScheme.primary;
    final muted = context.palette.muted;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? ink : Theme.of(context).colorScheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.control),
          side: BorderSide(color: selected ? ink : context.palette.hairline),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(Radii.control),
          onTap: onTap,
          child: SizedBox(
            height: 54,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(label, maxLines: 1, overflow: TextOverflow.fade, softWrap: false,
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: selected ? Colors.white.withValues(alpha: 0.85) : muted)),
                Text(count, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, height: 1.2, color: selected ? Colors.white : null)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Day extends StatelessWidget {
  const _Day({required this.routine, required this.weekday, required this.isToday});

  final Routine routine;
  final int weekday;
  final bool isToday;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final now = TimeOfDay.now();
    final clock = '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';

    return Card(
      child: Column(
        children: [
          for (final (i, p) in routine.periods.indexed) ...[
            if (i > 0 && !p.isBreak && !routine.periods[i - 1].isBreak) const Divider(height: 1),
            Builder(builder: (context) {
              final periodName = context.pick(p.nameEn, p.nameBn);
              if (p.isBreak) {
                return Container(
                  color: context.palette.field,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  child: Row(
                    children: [
                      Icon(Icons.free_breakfast_outlined, size: 18, color: muted),
                      const SizedBox(width: 8),
                      Expanded(child: Text(periodName.isEmpty ? t.breakTime : periodName, style: TextStyle(color: muted, fontWeight: FontWeight.w600, fontSize: 13))),
                      Text('${context.clock(p.startTime)} – ${context.clock(p.endTime)}', style: TextStyle(color: muted, fontSize: 13)),
                    ],
                  ),
                );
              }
              final entry = routine.at(weekday, p.number);
              final on = isToday && p.startTime.compareTo(clock) <= 0 && p.endTime.compareTo(clock) > 0;
              return Container(
                color: on ? context.school.wash : null,
                padding: const EdgeInsets.fromLTRB(16, 12, 14, 12),
                child: Row(
                  children: [
                    SizedBox(
                      width: 58,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(context.clock(p.startTime), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                          Text(context.clock(p.endTime), style: TextStyle(color: muted, fontSize: 12.5)),
                        ],
                      ),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            entry == null ? t.noClass : context.pick(entry.subjectEn, entry.subjectBn),
                            style: Theme.of(context).textTheme.titleSmall?.copyWith(color: entry == null ? muted : null),
                          ),
                          if (entry?.teacherEn != null) Text(context.pick(entry!.teacherEn, entry.teacherBn), style: TextStyle(color: muted, fontSize: 13)),
                        ],
                      ),
                    ),
                    if (on) Pill(t.classNow, color: Theme.of(context).colorScheme.primary) else Text('P${context.number(p.number)}', style: TextStyle(color: muted, fontSize: 12)),
                  ],
                ),
              );
            }),
          ],
        ],
      ),
    );
  }
}

/// A child's admit card, as the school prints it: exam, student, dates, seat and rules.
class AdmitCardScreen extends ConsumerWidget {
  const AdmitCardScreen({super.key, required this.childId, required this.examId});

  final String childId;
  final String examId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final key = (childId, examId);

    return Scaffold(
      appBar: AppBar(title: PageTitle(t.admitCard)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(admitCardProvider(key).future),
        child: AsyncBody(
          value: ref.watch(admitCardProvider(key)),
          onRetry: () => ref.invalidate(admitCardProvider(key)),
          builder: (card) {
            final klass = [card.className, card.sectionName].whereType<String>().join(' · ');
            final group = context.pick(card.groupEn, card.groupBn);
            final photo = card.photo;
            final first = card.firstDay;
            final last = card.lastDay;
            final muted = context.palette.muted;

            Widget row(String label, String value) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(width: 96, child: Text(label, style: TextStyle(color: muted, fontSize: 13.5))),
                      Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w600))),
                    ],
                  ),
                );

            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                Card(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // the school's band with the card's name in gold
                      Container(
                        color: context.school.ink,
                        padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
                        child: Row(
                          children: [
                            Container(
                              width: 42,
                              height: 42,
                              padding: const EdgeInsets.all(4),
                              decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                              child: ClipOval(child: SchoolLogo(url: card.schoolLogo, size: 34)),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(context.pick(card.schoolEn, card.schoolBn), style: serif.copyWith(color: Colors.white, fontSize: 16, height: 1.2)),
                                  Text(t.admitCard.toUpperCase(),
                                      style: const TextStyle(color: SchoolColors.gold, fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 1.6)),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
                        child: Text([context.pick(card.examEn, card.examBn), ?card.year].join(' · '),
                            style: serif.copyWith(fontSize: 19, color: Theme.of(context).colorScheme.onSurface)),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              width: 78,
                              height: 96,
                              decoration: BoxDecoration(
                                color: context.palette.field,
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: context.palette.hairline),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child: photo == null
                                  ? Icon(Icons.person_rounded, size: 34, color: muted)
                                  : Image.network(photo, fit: BoxFit.cover, errorBuilder: (_, _, _) => Icon(Icons.person_rounded, size: 34, color: muted)),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                children: [
                                  row(t.studentName, context.pick(card.studentEn, card.studentBn)),
                                  if (klass.isNotEmpty) row(t.className, klass),
                                  if (group.isNotEmpty) row(t.groupName, group),
                                  row(t.roll, card.rollNumber ?? '-'),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (first != null || card.seatNo != null)
                        Container(
                          decoration: BoxDecoration(border: Border(top: BorderSide(color: context.palette.hairline))),
                          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                          child: Column(
                            children: [
                              if (first != null)
                                row(t.examDates, first == last || last == null ? context.day(first) : '${context.day(first)} – ${context.day(last)}'),
                              if (card.seatNo != null)
                                row(t.seat, t.roomSeat([card.room, card.building].whereType<String>().join(', '), card.seatNo!)),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
                if (card.rules.isNotEmpty) ...[
                  SectionHeader(t.examRules),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        children: [
                          for (final (i, rule) in card.rules.indexed)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [Text('${context.number(i + 1)}. ', style: TextStyle(color: muted)), Expanded(child: Text(rule))],
                              ),
                            ),
                        ],
                      ),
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
