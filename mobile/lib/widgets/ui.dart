import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/theme.dart';
import '../l10n/app_localizations.dart';

/*
 * The app's building blocks, on top of the theme: so every screen speaks the same language.
 */

/// A section's title, with an optional action at its end ("See all").
class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {super.key, this.action, this.padding = const EdgeInsets.fromLTRB(2, 18, 2, 8)});

  final String title;
  final Widget? action;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding,
      child: Row(
        children: [
          Expanded(child: Text(title, style: serif.copyWith(fontSize: 18, color: Theme.of(context).colorScheme.onSurface))),
          ?action,
        ],
      ),
    );
  }
}

/// "See all": a section's link, in the school's colour.
class SectionLink extends StatelessWidget {
  const SectionLink(this.label, {super.key, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => TextButton(
        onPressed: onTap,
        style: TextButton.styleFrom(minimumSize: const Size(44, 40), padding: const EdgeInsets.symmetric(horizontal: 8)),
        child: Text(label),
      );
}

/// An app bar's title with a quiet line under it: "Attendance" / "Rahim Uddin · Six A".
class PageTitle extends StatelessWidget {
  const PageTitle(this.title, {super.key, this.subtitle});

  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    final sub = subtitle;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        if (sub != null && sub.isNotEmpty)
          Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13, color: context.palette.muted, fontWeight: FontWeight.w400)),
      ],
    );
  }
}

/// The first screen of a bottom-bar tab: a panel in the school's colour with the gold mark,
/// the title in white serif, an optional line under it and an action at its end.
class InkHeader extends StatelessWidget {
  const InkHeader({super.key, required this.title, this.subtitle, this.action, this.bottom});

  final String title;
  final String? subtitle;
  final Widget? action;

  /// Under the title, still on the panel (a profile's details).
  final Widget? bottom;

  @override
  Widget build(BuildContext context) {
    final sub = subtitle;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Container(
        width: double.infinity,
        color: context.school.ink,
        padding: EdgeInsets.fromLTRB(20, MediaQuery.paddingOf(context).top + 16, 16, 18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const GoldMark(),
                      const SizedBox(height: 8),
                      Text(title, style: serif.copyWith(color: Colors.white, fontSize: 26, height: 1.2)),
                      if (sub != null && sub.isNotEmpty)
                        Text(sub, style: TextStyle(color: Colors.white.withValues(alpha: 0.78), fontSize: 14)),
                    ],
                  ),
                ),
                ?action,
              ],
            ),
            ?bottom,
          ],
        ),
      ),
    );
  }
}

/// A button on the school's colour: white on a faint white fill.
class InkHeaderButton extends StatelessWidget {
  const InkHeaderButton({super.key, required this.icon, required this.label, required this.onPressed});

  final IconData icon;
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => TextButton.icon(
        onPressed: onPressed,
        icon: Icon(icon, size: 19),
        label: Text(label),
        style: TextButton.styleFrom(
          foregroundColor: Colors.white,
          backgroundColor: Colors.white.withValues(alpha: 0.12),
          minimumSize: const Size(44, 40),
          padding: const EdgeInsets.symmetric(horizontal: 14),
        ),
      );
}

/// The bar at the foot of a form or a sheet: white, a hairline above, its buttons inside.
class ActionBar extends StatelessWidget {
  const ActionBar({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          border: Border(top: BorderSide(color: context.palette.hairline)),
        ),
        child: SafeArea(top: false, child: Padding(padding: const EdgeInsets.fromLTRB(16, 12, 16, 12), child: child)),
      );
}

/// Figures side by side, parted by hairlines: a big number over a small label.
class StatRow extends StatelessWidget {
  const StatRow({super.key, required this.stats, this.center = false});

  final List<({String value, String label, Color? color})> stats;
  final bool center;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        children: [
          for (final (i, s) in stats.indexed) ...[
            if (i > 0) const VerticalDivider(width: 24),
            Expanded(
              child: Column(
                crossAxisAlignment: center ? CrossAxisAlignment.center : CrossAxisAlignment.start,
                children: [
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(s.value, style: TextStyle(fontSize: 19, fontWeight: FontWeight.w700, height: 1.25, color: s.color)),
                  ),
                  Text(s.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.palette.muted)),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// A round icon button on white with a hairline: month arrows and the like.
class SoftIconButton extends StatelessWidget {
  const SoftIconButton({super.key, required this.icon, required this.tooltip, required this.onPressed});

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
        icon: Icon(icon),
        tooltip: tooltip,
        onPressed: onPressed,
        style: IconButton.styleFrom(
          backgroundColor: Theme.of(context).colorScheme.surface,
          side: BorderSide(color: context.palette.hairline),
          minimumSize: const Size(44, 44),
        ),
      );
}

/// The short gold bar that marks a page's title: "you are here".
class GoldMark extends StatelessWidget {
  const GoldMark({super.key});

  @override
  Widget build(BuildContext context) => Container(
        width: 28,
        height: 3,
        decoration: BoxDecoration(color: SchoolColors.gold, borderRadius: BorderRadius.circular(2)),
      );
}

/// A small tinted label: a status, a category. The colour carries the meaning.
class Pill extends StatelessWidget {
  const Pill(this.label, {super.key, required this.color, this.icon});

  final String label;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(99)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 14, color: color), const SizedBox(width: 4)],
          Text(label, style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: 12.5, height: 1.2)),
        ],
      ),
    );
  }
}

/// An icon in a soft tinted square: the start of a list row or a shortcut.
class IconBadge extends StatelessWidget {
  const IconBadge(this.icon, {super.key, this.color, this.size = 44});

  final IconData icon;
  final Color? color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = color ?? Theme.of(context).colorScheme.primary;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: c.withValues(alpha: 0.10), borderRadius: BorderRadius.circular(size * 0.25)),
      child: Icon(icon, color: c, size: size * 0.5),
    );
  }
}

/// A shortcut tile: an icon and a label, in a card. For grids of what a screen offers.
class ShortcutTile extends StatelessWidget {
  const ShortcutTile({super.key, required this.icon, required this.label, required this.onTap, this.color});

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: EdgeInsets.zero,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              IconBadge(icon, color: color, size: 40),
              const SizedBox(width: 10),
              Expanded(
                child: Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: Theme.of(context).textTheme.titleSmall),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Shortcut tiles side by side: two on a phone, more on a wider screen.
class ShortcutGrid extends StatelessWidget {
  const ShortcutGrid({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) => GridView.count(
        crossAxisCount: (box.maxWidth / 160).floor().clamp(2, 4),
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        mainAxisExtent: 68,
        children: children,
      ),
    );
  }
}

/// The SNCMT logo on a white tile, as on the app icon (assets/brand/logo.png, drawn by
/// mobile/store/make-icons.mjs).
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 72, this.onDark = false});

  final double size;

  /// On the school's colour: ringed faintly in white. On the desk: a hairline instead.
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      padding: EdgeInsets.all(size * 0.14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(size * 0.26),
        border: onDark ? null : Border.all(color: context.palette.hairline),
        boxShadow: onDark ? [BoxShadow(color: Colors.white.withValues(alpha: 0.12), spreadRadius: 6)] : null,
      ),
      child: Image.asset('assets/brand/logo.png', fit: BoxFit.contain, semanticLabel: 'SNCMT'),
    );
  }
}

/// "Good morning" and so on, by the phone's clock.
String greeting(AppLocalizations t) {
  final hour = DateTime.now().hour;
  if (hour < 12) return t.goodMorning;
  if (hour < 17) return t.goodAfternoon;
  return t.goodEvening;
}

/// Fades and rises into place, after `index` steps: list items arrive one after another.
class FadeSlideIn extends StatelessWidget {
  const FadeSlideIn({super.key, required this.child, this.index = 0});

  final Widget child;
  final int index;

  @override
  Widget build(BuildContext context) {
    // a short cascade: later items barely wait, so long lists never feel slow
    final delay = (index.clamp(0, 8)) * 0.06;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 420 + (delay * 1000).round()),
      curve: Interval(delay / (0.42 + delay), 1, curve: Curves.easeOutCubic),
      child: child,
      builder: (context, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(offset: Offset(0, (1 - t) * 14), child: child),
      ),
    );
  }
}

/// A plain, calm empty or info state: an icon and a sentence.
class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.message});

  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
      child: Column(
        children: [
          IconBadge(icon, color: context.palette.muted, size: 56),
          const SizedBox(height: 14),
          Text(message, textAlign: TextAlign.center, style: TextStyle(color: context.palette.muted)),
        ],
      ),
    );
  }
}
