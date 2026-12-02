import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/child_avatar.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../guardian/family.dart';
import '../messages/messages.dart';

/// A card per child with the day at a glance (today's attendance, fees due, homework due), the
/// latest messages, then the school's coming holidays. A child opens their page. The greeting
/// is in the panel above (HomeScreen).
class GuardianHome extends ConsumerWidget {
  const GuardianHome({super.key, required this.me});

  final Me me;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    // the inbox's first page; a failure just leaves the section out
    final latest = ref.watch(messageListProvider(false)).value?.items.take(2).toList() ?? const <AppMessage>[];

    return RefreshIndicator(
      onRefresh: () {
        ref.invalidate(messageListProvider(false));
        ref.invalidate(unreadMessagesProvider);
        return ref.refresh(familyHomeProvider.future);
      },
      child: AsyncBody(
        value: ref.watch(familyHomeProvider),
        onRetry: () => ref.invalidate(familyHomeProvider),
        builder: (home) => ListView(
          padding: const EdgeInsets.fromLTRB(16, 2, 16, 24),
          children: [
            SectionHeader(t.myChildren),
            if (home.children.isEmpty) EmptyState(icon: Icons.family_restroom_rounded, message: t.noChildren),
            for (final (i, child) in home.children.indexed) FadeSlideIn(index: i, child: _ChildCard(child: child)),
            if (latest.isNotEmpty) ...[
              SectionHeader(t.latestMessages, action: SectionLink(t.seeAll, onTap: () => context.go('/messages'))),
              for (final (i, m) in latest.indexed)
                FadeSlideIn(index: home.children.length + i, child: _MessageCard(message: m)),
            ],
            if (home.upcoming.isNotEmpty) ...[
              SectionHeader(t.upcomingHolidays),
              FadeSlideIn(
                index: home.children.length + latest.length,
                child: Card(
                  child: Column(
                    children: [
                      for (final (i, h) in home.upcoming.indexed) ...[
                        if (i > 0) const Divider(height: 1, indent: 72),
                        ListTile(
                          leading: _DateBadge(date: h.from),
                          title: Text(context.pick(h.nameEn, h.nameBn)),
                          subtitle: Text(h.from == h.to ? context.weekdayDay(h.from) : '${context.day(h.from)} – ${context.day(h.to)}'),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// A day of the month in a small calendar-like square: "12 / Oct".
class _DateBadge extends StatelessWidget {
  const _DateBadge({required this.date});

  final String date;

  @override
  Widget build(BuildContext context) {
    final ink = Theme.of(context).colorScheme.primary;
    final parts = context.day(date).split(' ');
    return Container(
      width: 44,
      height: 44,
      decoration: BoxDecoration(color: context.school.wash, borderRadius: BorderRadius.circular(Radii.control)),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(parts.first, style: TextStyle(color: ink, fontWeight: FontWeight.w700, fontSize: 16, height: 1.1)),
          if (parts.length > 1) Text(parts.last, style: TextStyle(color: ink, fontSize: 11, height: 1.1)),
        ],
      ),
    );
  }
}

class _ChildCard extends StatelessWidget {
  const _ChildCard({required this.child});

  final Child child;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final today = child.today;
    final muted = context.palette.muted;

    return Card(
      child: InkWell(
        onTap: () => context.push('/child/${child.id}'),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 12, 14),
          child: Column(
            children: [
              Row(
                children: [
                  ChildAvatar(child: child, radius: 22),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(context.pick(child.nameEn, child.nameBn), style: Theme.of(context).textTheme.titleMedium),
                        if (child.className != null) Text(classLine(context, child), style: TextStyle(color: muted, fontSize: 13.5)),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, color: muted),
                ],
              ),
              const SizedBox(height: 14),
              const Divider(height: 1),
              const SizedBox(height: 12),
              IntrinsicHeight(
                child: Row(
                  children: [
                    _Fact(
                      label: t.today,
                      value: today == null
                          ? Text('—', style: TextStyle(color: muted, fontWeight: FontWeight.w700, fontSize: 17))
                          : StatusChip(status: today),
                    ),
                    const VerticalDivider(width: 24),
                    _Fact(
                      label: t.feesDue,
                      value: Text(
                        child.hasDues ? context.money(child.duesTotal) : t.noDues,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 17,
                          color: child.hasDues ? AttendanceStatus.absent.color : AttendanceStatus.present.color,
                        ),
                      ),
                    ),
                    const VerticalDivider(width: 24),
                    _Fact(
                      label: t.homeworkDue,
                      value: Text(context.number(child.homeworkTotal), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17)),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One fact of a child's card: its value over a small label.
class _Fact extends StatelessWidget {
  const _Fact({required this.label, required this.value});

  final String label;
  final Widget value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: value),
          const SizedBox(height: 2),
          Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: context.palette.muted, fontSize: 12)),
        ],
      ),
    );
  }
}

/// A message, as in the inbox; opening it marks it read and goes to what it is about.
class _MessageCard extends ConsumerWidget {
  const _MessageCard({required this.message});

  final AppMessage message;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final look = messageLook(message.type, theme.colorScheme);
    final (:title, :body) = messageText(context, message);
    final unread = !message.read;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: InkWell(
        onTap: () {
          ref.read(messageListProvider(false).notifier).markRead(message).catchError((_) {});
          final route = messageRoute(message.type, message.studentId);
          if (route != null) context.push(route);
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              IconBadge(look.icon, color: look.color, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(title, style: theme.textTheme.titleSmall?.copyWith(fontWeight: unread ? FontWeight.w700 : null))),
                        Text(messageAge(context, message.createdAt), style: theme.textTheme.bodySmall),
                        if (unread) ...[
                          const SizedBox(width: 8),
                          Container(width: 9, height: 9, decoration: BoxDecoration(color: context.school.brand, shape: BoxShape.circle)),
                        ],
                      ],
                    ),
                    if (body.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(body, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: context.palette.muted, fontSize: 13.5)),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Class Six · A · Roll 12".
String classLine(BuildContext context, Child child) {
  final t = AppLocalizations.of(context);
  final className = [child.className, child.sectionName].whereType<String>().join(' · ');
  return t.classAndRoll(className, child.rollNumber ?? '-');
}
