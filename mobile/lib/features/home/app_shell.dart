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
      bottomNavigationBar: BookmarkBar(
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

typedef BarItem = ({IconData icon, IconData selectedIcon, String label, int count});

/// The bookmark bar: a floating teal cover above the screen's edge. The open tab carries a gold
/// ribbon hanging from the bar's top edge, like the bookmark in a book, and the ribbon slides to
/// a tab when it opens. Every tab keeps its label; unread counts are red.
class BookmarkBar extends StatelessWidget {
  const BookmarkBar({super.key, required this.selected, required this.onSelect, required this.items});

  final int selected;
  final ValueChanged<int> onSelect;
  final List<BarItem> items;

  static const _height = 70.0;
  static const _ribbonWidth = 26.0;

  @override
  Widget build(BuildContext context) {
    final ink = context.school.ink;
    // the ribbon's slide follows the phone's "remove animations" setting
    final still = MediaQuery.disableAnimationsOf(context);

    return SafeArea(
      top: false,
      minimum: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 4, 14, 8),
        child: Container(
          height: _height,
          decoration: BoxDecoration(
            color: ink,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [BoxShadow(color: ink.withValues(alpha: 0.30), blurRadius: 28, offset: const Offset(0, 12))],
          ),
          child: LayoutBuilder(
            builder: (context, box) {
              final slot = box.maxWidth / items.length;
              return Stack(
                children: [
                  Row(
                    children: [
                      for (final (i, item) in items.indexed)
                        Expanded(child: _Tab(item: item, selected: i == selected, onTap: () => onSelect(i))),
                    ],
                  ),
                  // the gold "you are here"
                  AnimatedPositioned(
                    duration: still ? Duration.zero : const Duration(milliseconds: 380),
                    curve: Curves.easeOutBack,
                    top: 0,
                    left: slot * selected + (slot - _ribbonWidth) / 2,
                    child: const IgnorePointer(
                      child: ClipPath(
                        clipper: _RibbonClipper(),
                        child: SizedBox(width: _ribbonWidth, height: 18, child: ColoredBox(color: SchoolColors.gold)),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// A ribbon's end: straight across the top, a V cut out of the bottom.
class _RibbonClipper extends CustomClipper<Path> {
  const _RibbonClipper();

  @override
  Path getClip(Size size) => Path()
    ..moveTo(0, 0)
    ..lineTo(size.width, 0)
    ..lineTo(size.width, size.height)
    ..lineTo(size.width / 2, size.height * 0.68)
    ..lineTo(0, size.height)
    ..close();

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

class _Tab extends StatelessWidget {
  const _Tab({required this.item, required this.selected, required this.onTap});

  final BarItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? Colors.white : Colors.white.withValues(alpha: 0.62);
    final count = item.count;
    final ink = context.school.ink;

    return Semantics(
      button: true,
      selected: selected,
      label: count > 0 ? '${item.label}, $count' : item.label,
      excludeSemantics: true,
      child: InkResponse(
        onTap: onTap,
        containedInkWell: true,
        highlightShape: BoxShape.rectangle,
        borderRadius: BorderRadius.circular(18),
        child: Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  Icon(selected ? item.selectedIcon : item.icon, color: color, size: 25),
                  if (count > 0)
                    Positioned(
                      top: -4,
                      left: 15,
                      child: Container(
                        constraints: const BoxConstraints(minWidth: 18),
                        height: 18,
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFFE5484D),
                          borderRadius: BorderRadius.circular(9),
                          border: Border.all(color: ink, width: 2),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          count > 99 ? '99+' : context.number(count),
                          style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700, height: 1),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 2),
              Text(
                item.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: color, fontSize: 11.5, fontWeight: selected ? FontWeight.w700 : FontWeight.w500, height: 1.2),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
