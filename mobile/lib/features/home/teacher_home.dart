import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../teacher/teacher.dart';

/// The teacher's day: the tools (routine, attendance for a class teacher or with the school's
/// permission, homework, marks), then today's classes in time order, the one on now marked. The
/// greeting is in the panel above (HomeScreen).
class TeacherHome extends ConsumerWidget {
  const TeacherHome({super.key, required this.me});

  final Me me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    // the class teacher takes their section's roll without the permission; until the server
    // says, the permission decides
    final canMark = ref.watch(rollCallAccessProvider).value?.canTakeAny ?? me.permissions.contains('attendance:mark');
    final dayValue = ref.watch(myDayProvider);

    return RefreshIndicator(
      onRefresh: () {
        ref.invalidate(rollCallAccessProvider);
        return ref.refresh(myDayProvider.future);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
        children: [
          // The tools always show, even while today's classes load or fail to load.
          FadeSlideIn(
            child: ShortcutGrid(
              children: [
                ShortcutTile(icon: Icons.calendar_view_week_rounded, label: t.weeklyRoutine, onTap: () => context.push('/teacher/week')),
                if (canMark)
                  ShortcutTile(icon: Icons.fact_check_rounded, label: t.takeAttendance, onTap: () => context.push('/teacher/attendance')),
                ShortcutTile(icon: Icons.menu_book_rounded, label: t.homework, onTap: () => context.push('/teacher/homework')),
                ShortcutTile(icon: Icons.edit_note_rounded, label: t.examMarks, onTap: () => context.push('/teacher/marks')),
              ],
            ),
          ),
          _TodaySection(day: dayValue, onRetry: () => ref.invalidate(myDayProvider)),
        ],
      ),
    );
  }
}

/// Today's classes, with their own spinner or error so the rest of the home stays usable.
class _TodaySection extends StatelessWidget {
  const _TodaySection({required this.day, required this.onRetry});

  final AsyncValue<TeacherDay> day;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final data = day.value;
    if (data == null) {
      final error = day.error;
      if (error == null) {
        return const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()));
      }
      final message = switch (error) {
        ApiException(isNetwork: true) => t.networkError,
        ApiException e => e.message,
        _ => t.somethingWentWrong,
      };
      return Column(
        children: [
          EmptyState(icon: Icons.cloud_off_rounded, message: message),
          const SizedBox(height: 8),
          FilledButton.tonal(onPressed: onRetry, child: Text(t.retry)),
        ],
      );
    }

    final week = SectionLink(t.weeklyRoutine, onTap: () => context.push('/teacher/week'));
    if (!data.isSchoolDay) {
      final holiday = context.pick(data.offEn, data.offBn);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SectionHeader(context.weekdayDay(data.date), action: week),
          FadeSlideIn(
            index: 1,
            child: Card(
              color: context.school.wash,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    const IconBadge(Icons.beach_access_rounded, size: 44),
                    const SizedBox(width: 12),
                    Expanded(child: Text(holiday.isEmpty ? t.holiday : holiday, style: Theme.of(context).textTheme.titleMedium)),
                  ],
                ),
              ),
            ),
          ),
        ],
      );
    }

    final taking = data.classes.where((c) => c.held && !c.coveredByOther).length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(t.classesToday(context.number(taking)), action: week),
        if (data.classes.isEmpty)
          EmptyState(icon: Icons.free_breakfast_outlined, message: t.noClassesToday)
        else
          FadeSlideIn(index: 1, child: _TodayList(classes: data.classes)),
      ],
    );
  }
}

/// Where a class stands against the clock.
enum _When { done, now, next, later }

/// Today's classes in one card: time, subject, section, and where each stands now.
class _TodayList extends StatelessWidget {
  const _TodayList({required this.classes});

  final List<TeacherClass> classes;

  @override
  Widget build(BuildContext context) {
    // "HH:mm" sorts like the time it is
    final now = TimeOfDay.now();
    final clock = '${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';
    final when = <_When>[];
    var nextFound = false;
    for (final c in classes) {
      final (start, end) = (c.startTime, c.endTime);
      if (start == null || end == null) {
        when.add(_When.later);
      } else if (end.compareTo(clock) <= 0) {
        when.add(_When.done);
      } else if (start.compareTo(clock) <= 0) {
        when.add(_When.now);
      } else if (!nextFound && c.held && !c.coveredByOther) {
        // the first class still to come that this teacher takes
        nextFound = true;
        when.add(_When.next);
      } else {
        when.add(_When.later);
      }
    }

    return Card(
      child: Column(
        children: [
          for (final (i, c) in classes.indexed) ...[
            if (i > 0) const Divider(height: 1),
            _ClassRow(item: c, when: when[i]),
          ],
        ],
      ),
    );
  }
}

class _ClassRow extends StatelessWidget {
  const _ClassRow({required this.item, required this.when});

  final TeacherClass item;
  final _When when;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final off = !item.held || item.coveredByOther;
    final on = !off && when == _When.now;
    final start = item.startTime;

    final note = [
      item.sectionLabel,
      if (item.coveredByOther) t.coveredBy(context.pick(item.coveredByEn, item.coveredByBn)),
    ].join(' · ');

    final Widget? pill = switch ((off, when)) {
      (true, _) when !item.held => Pill(t.notHeld, color: muted),
      (true, _) => null,
      (_, _When.now) => Pill(t.classNow, color: Theme.of(context).colorScheme.primary),
      _ when item.isSubstitute => Pill(t.substituteClass, color: SchoolColors.goldDeep, icon: Icons.swap_horiz_rounded),
      (_, _When.next) => Pill(t.classNext, color: context.school.brand),
      (_, _When.done) => Pill(t.classDone, color: muted),
      _ => null,
    };

    return Container(
      color: on ? context.school.wash : null,
      padding: const EdgeInsets.fromLTRB(16, 12, 14, 12),
      constraints: const BoxConstraints(minHeight: 60),
      child: Row(
        children: [
          SizedBox(
            width: 54,
            child: Text(
              start == null ? context.number(item.periodNumber) : context.clock(start),
              style: TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 13.5,
                color: on ? Theme.of(context).colorScheme.primary : (when == _When.done || off ? muted : null),
              ),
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
                Text(note, style: TextStyle(color: muted, fontSize: 13)),
              ],
            ),
          ),
          if (pill != null) ...[const SizedBox(width: 8), pill],
        ],
      ),
    );
  }
}
