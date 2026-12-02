import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../messages/messages.dart';
import '../notices/notices.dart';

/// The app's four places, along the bottom: Home, Messages, Notices and Profile. Each tab keeps
/// its own back stack; a child's or a teacher's screens open over the bar.
class AppShell extends ConsumerWidget {
  const AppShell({super.key, required this.shell});

  final StatefulNavigationShell shell;

  void _select(int index) {
    // tapping the open tab again goes back to its first screen
    shell.goBranch(index, initialLocation: index == shell.currentIndex);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    // a failed count just hides the badge
    final messages = ref.watch(unreadMessagesProvider).value ?? 0;
    final notices = ref.watch(unreadNoticesProvider).value ?? 0;

    return Scaffold(
      body: shell,
      bottomNavigationBar: _BottomBar(
        selected: shell.currentIndex,
        onSelect: _select,
        items: [
          (icon: Icons.home_outlined, selectedIcon: Icons.home_rounded, label: t.navHome, count: 0),
          (icon: Icons.chat_bubble_outline_rounded, selectedIcon: Icons.chat_bubble_rounded, label: t.navMessages, count: messages),
          (icon: Icons.campaign_outlined, selectedIcon: Icons.campaign_rounded, label: t.navNotices, count: notices),
          (icon: Icons.person_outline_rounded, selectedIcon: Icons.person_rounded, label: t.navProfile, count: 0),
        ],
      ),
    );
  }
}

typedef _Item = ({IconData icon, IconData selectedIcon, String label, int count});

/// The bar in the school's deep colour (as on the website's phone menu): white icons, a gold
/// mark over the open tab, red counts for what is unread.
class _BottomBar extends StatelessWidget {
  const _BottomBar({required this.selected, required this.onSelect, required this.items});

  final int selected;
  final ValueChanged<int> onSelect;
  final List<_Item> items;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.school.ink,
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 64,
          child: Row(
            children: [
              for (final (i, item) in items.indexed)
                Expanded(child: _NavItem(item: item, selected: i == selected, onTap: () => onSelect(i))),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({required this.item, required this.selected, required this.onTap});

  final _Item item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? Colors.white : Colors.white.withValues(alpha: 0.72);
    final count = item.count;

    return Semantics(
      button: true,
      selected: selected,
      label: count > 0 ? '${item.label}, $count' : item.label,
      excludeSemantics: true,
      child: InkResponse(
        onTap: onTap,
        containedInkWell: true,
        highlightShape: BoxShape.rectangle,
        child: Stack(
          alignment: Alignment.center,
          children: [
            // the gold "you are here"
            Positioned(
              top: 0,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOut,
                width: selected ? 34 : 0,
                height: 3,
                decoration: const BoxDecoration(
                  color: SchoolColors.gold,
                  borderRadius: BorderRadius.vertical(bottom: Radius.circular(3)),
                ),
              ),
            ),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Badge(
                  isLabelVisible: count > 0,
                  label: Text(count > 99 ? '99+' : context.number(count)),
                  child: Icon(selected ? item.selectedIcon : item.icon, color: color, size: 25),
                ),
                const SizedBox(height: 3),
                Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: color, fontSize: 12, fontWeight: selected ? FontWeight.w700 : FontWeight.w500, height: 1.2),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
