import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api_client.dart';
import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/child_avatar.dart';
import '../../widgets/ui.dart';
import '../home/guardian_home.dart';
import 'family.dart';
import 'homework_screens.dart';
import 'result_screens.dart';
import 'results.dart';

/// One child's page: attendance today and this month, fees due, homework due soon and the
/// admit cards the school has released. From the same GET /family as the home.
class ChildScreen extends ConsumerWidget {
  const ChildScreen({super.key, required this.childId});

  final String childId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final home = ref.watch(familyHomeProvider);

    final child = home.value?.child(childId);

    return Scaffold(
      appBar: AppBar(
        title: child == null
            ? null
            : PageTitle(context.pick(child.nameEn, child.nameBn), subtitle: child.className == null ? null : classLine(context, child)),
      ),
      body: RefreshIndicator(
        onRefresh: () {
          ref.invalidate(resultsProvider(childId));
          return ref.refresh(familyHomeProvider.future);
        },
        child: Builder(
          builder: (context) {
            final data = home.value;
            final child = data?.child(childId);
            final base = '/child/$childId';
            // The options only need the child's id, so they show even when the data can't load.
            final tools = FadeSlideIn(
              index: 1,
              child: ShortcutGrid(
                children: [
                  ShortcutTile(icon: Icons.event_available_rounded, label: t.attendance, onTap: () => context.push('$base/attendance')),
                  ShortcutTile(icon: Icons.menu_book_rounded, label: t.homework, onTap: () => context.push('$base/homework')),
                  ShortcutTile(icon: Icons.calendar_view_week_rounded, label: t.classRoutine, onTap: () => context.push('$base/routine')),
                  ShortcutTile(icon: Icons.request_quote_rounded, label: t.fees, onTap: () => context.push('$base/fees')),
                ],
              ),
            );

            if (data == null || child == null) {
              final error = home.error;
              Widget status;
              if (data != null) {
                status = EmptyState(icon: Icons.family_restroom_rounded, message: t.noChildren);
              } else if (error == null) {
                status = const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()));
              } else {
                final message = switch (error) {
                  ApiException(isNetwork: true) => t.networkError,
                  ApiException e => e.message,
                  _ => t.somethingWentWrong,
                };
                status = Column(
                  children: [
                    EmptyState(icon: Icons.cloud_off_rounded, message: message),
                    FilledButton.tonal(onPressed: () => ref.invalidate(familyHomeProvider), child: Text(t.retry)),
                  ],
                );
              }
              return ListView(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
                children: [tools, const SizedBox(height: 12), status],
              );
            }

            final base2 = '/child/${child.id}';
            final sections = <Widget>[
              _ProfileCard(child: child),
              _MonthCard(child: child),
              _DuesCard(child: child, onlinePayment: data.onlinePayment),
              tools,
              if (child.homework.isNotEmpty) ...[
                SectionHeader(t.homeworkDueSoon, action: SectionLink(t.seeAll, onTap: () => context.push('$base2/homework'))),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    child: Column(children: [for (final hw in child.homework) HomeworkTile(childId: child.id, homework: hw, inCard: false)]),
                  ),
                ),
              ],
              SectionHeader(t.results),
              ResultList(childId: child.id),
              if (child.admitCards.isNotEmpty) ...[
                SectionHeader(t.admitCards),
                Card(
                  child: Column(
                    children: [
                      for (final (i, exam) in child.admitCards.indexed) ...[
                        if (i > 0) const Divider(height: 1, indent: 68),
                        ListTile(
                          leading: const IconBadge(Icons.badge_rounded, size: 40),
                          title: Text(context.pick(exam.nameEn, exam.nameBn)),
                          trailing: const Icon(Icons.chevron_right_rounded),
                          onTap: () => context.push('$base2/admit-card/${exam.id}'),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ];
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
              children: [
                for (final (i, section) in sections.indexed)
                  Padding(
                    padding: EdgeInsets.only(bottom: section is SectionHeader ? 0 : 10),
                    child: i < 6 ? FadeSlideIn(index: i, child: section) : section,
                  ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// The child's photo, roll and today's attendance.
class _ProfileCard extends StatelessWidget {
  const _ProfileCard({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final today = child.today;
    final checkIn = child.checkInAt;

    return Card(
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            ChildAvatar(child: child, radius: 32),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (child.rollNumber != null) Text(t.rollNo(child.rollNumber!), style: TextStyle(color: context.palette.muted, fontSize: 13.5)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (today != null) StatusChip(status: today) else Pill(t.notMarkedYet, color: context.palette.muted),
                      if (checkIn != null) Text(t.checkedInAt(context.time(checkIn)), style: TextStyle(color: context.palette.muted, fontSize: 13)),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// This month's attendance: the rate, a bar of present / late / absent, and the counts.
class _MonthCard extends StatelessWidget {
  const _MonthCard({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final present = child.month[AttendanceStatus.present] ?? 0;
    final late = child.month[AttendanceStatus.late] ?? 0;
    final absent = child.month[AttendanceStatus.absent] ?? 0;
    final taken = present + late + absent;
    final rate = taken == 0 ? null : ((present + late) * 100 / taken).round();

    return Card(
      margin: EdgeInsets.zero,
      child: InkWell(
        onTap: () => context.push('/child/${child.id}/attendance'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(t.attendanceOfMonth(context.monthYear(DateTime.now())), style: serif.copyWith(fontSize: 17, color: Theme.of(context).colorScheme.onSurface)),
                  ),
                  if (rate != null)
                    Text('${context.number(rate)}%', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: Theme.of(context).colorScheme.primary)),
                ],
              ),
              if (taken > 0) ...[
                const SizedBox(height: 12),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: SizedBox(
                    height: 8,
                    child: Row(
                      children: [
                        for (final (n, status) in [(present, AttendanceStatus.present), (late, AttendanceStatus.late), (absent, AttendanceStatus.absent)])
                          if (n > 0) Expanded(flex: n, child: Container(color: status.color, margin: const EdgeInsets.only(right: 2))),
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 12),
              StatRow(
                stats: [
                  (value: context.number(present), label: t.present, color: AttendanceStatus.present.color),
                  (value: context.number(absent), label: t.absent, color: AttendanceStatus.absent.color),
                  (value: context.number(late), label: t.late, color: AttendanceStatus.late.color),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// What is owed now, in the school's soft colour: the total, the way to every fee (paid and
/// unpaid), and "Pay online" when the school takes fees online.
class _DuesCard extends StatelessWidget {
  const _DuesCard({required this.child, required this.onlinePayment});

  final Child child;

  /// The school takes fees online (its store is set and switched on).
  final bool onlinePayment;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final owes = child.hasDues;

    return Card(
      margin: EdgeInsets.zero,
      color: context.school.wash,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.card), side: BorderSide(color: context.school.wash)),
      child: InkWell(
        onTap: () => context.push('/child/${child.id}/fees'),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(owes ? t.feesDueCount(context.number(child.fees.length)) : t.feesDue, style: TextStyle(color: context.palette.muted, fontSize: 13)),
                    Text(
                      owes ? context.money(child.duesTotal) : t.noDues,
                      style: TextStyle(
                        fontSize: 21,
                        fontWeight: FontWeight.w700,
                        color: owes ? AttendanceStatus.absent.color : AttendanceStatus.present.color,
                      ),
                    ),
                    Text(t.seeAllFees, style: TextStyle(color: context.school.brand, fontWeight: FontWeight.w600, fontSize: 13)),
                  ],
                ),
              ),
              // only when the school has set up its SSLCommerz store and switched online payment on
              if (onlinePayment && owes)
                FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 44), padding: const EdgeInsets.symmetric(horizontal: 16)),
                  icon: const Icon(Icons.account_balance_wallet_rounded, size: 20),
                  label: Text(t.payOnline),
                  onPressed: () => context.push('/child/${child.id}/pay'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
