import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/app_update.dart';
import '../../core/config.dart';
import '../../core/open_link.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/school_logo.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../school/school.dart';
import 'guardian_home.dart';
import 'teacher_home.dart';

/// The guardian or teacher home, by the active role (Home v2): on the desk, the school and a
/// profile button, the greeting, and for someone with both roles the switch between them.
/// Messages, notices and the profile are on the bookmark bar (AppShell).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider).value;
    final me = auth?.me;
    if (me == null) return const SizedBox.shrink();
    final role = auth!.activeRole;
    final school = ref.watch(schoolProvider);

    // dark status-bar icons on the light desk
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: Column(
          children: [
            _Header(
              me: me,
              role: role,
              logo: me.schoolLogo ?? school?.logo,
              onRole: (r) => ref.read(authProvider.notifier).switchRole(r),
            ),
            const _UpdateBanner(),
            Expanded(
              child: switch (role) {
                Roles.guardian => GuardianHome(me: me),
                Roles.teacher => TeacherHome(me: me),
                _ => _NoAppRole(schoolCode: school?.code ?? ''),
              },
            ),
          ],
        ),
      ),
    );
  }
}

/// The school's crest and name, a round profile button, then "Good morning" over the user's
/// name in the school register's serif.
class _Header extends StatelessWidget {
  const _Header({required this.me, required this.role, required this.logo, required this.onRole});

  final Me me;
  final String? role;
  final String? logo;
  final ValueChanged<String> onRole;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final top = MediaQuery.paddingOf(context).top;
    final ink = context.school.ink;
    final muted = context.palette.muted;
    final initial = me.fullname.trim().isEmpty ? '?' : me.fullname.trim().characters.first;

    return Padding(
      padding: EdgeInsets.fromLTRB(20, top + 12, 16, 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: context.palette.hairline),
                ),
                child: ClipRRect(borderRadius: BorderRadius.circular(8), child: SchoolLogo(url: logo, size: 32)),
              ),
              const SizedBox(width: 10),
              // the whole name: it wraps, never "…"
              Expanded(
                child: Text(
                  me.schoolName(Localizations.localeOf(context)),
                  style: TextStyle(color: muted, fontSize: 13, fontWeight: FontWeight.w600, height: 1.25),
                ),
              ),
              const SizedBox(width: 8),
              Tooltip(
                message: t.navProfile,
                child: Material(
                  color: ink,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: () => context.go('/settings'),
                    child: SizedBox.square(
                      dimension: 44,
                      child: Center(child: Text(initial, style: serif.copyWith(color: Colors.white, fontSize: 17))),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(greeting(t), style: TextStyle(color: muted, fontSize: 15)),
          Text(
            me.fullname,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: serif.copyWith(color: ink, fontSize: 30, height: 1.1, letterSpacing: -0.2),
          ),
          if (me.appRoles.length > 1) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              children: [
                for (final (value, label) in [(Roles.guardian, t.guardian), (Roles.teacher, t.teacher)])
                  ChoicePill(label: label, selected: value == role, onTap: () => onRole(value)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// A rounded choice on the desk: white with a hairline, or filled teal when chosen. Children and
/// roles are picked with these.
class ChoicePill extends StatelessWidget {
  const ChoicePill({super.key, required this.label, required this.selected, required this.onTap, this.leading});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  /// A small round initial in front of the label (a child).
  final String? leading;

  @override
  Widget build(BuildContext context) {
    final ink = context.school.ink;
    final lead = leading;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? ink : Theme.of(context).colorScheme.surface,
        shape: StadiumBorder(side: BorderSide(color: selected ? ink : context.palette.hairline)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: selected ? null : onTap,
          child: Padding(
            padding: EdgeInsets.fromLTRB(lead == null ? 16 : 5, 5, 16, 5),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (lead != null) ...[
                  Container(
                    width: 30,
                    height: 30,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(shape: BoxShape.circle, color: selected ? const Color(0xFF34CCB5) : context.school.wash),
                    child: Text(lead, style: serif.copyWith(fontSize: 12, color: ink)),
                  ),
                  const SizedBox(width: 8),
                ],
                ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 30),
                  child: Center(
                    widthFactor: 1,
                    child: Text(
                      label,
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14, color: selected ? Colors.white : null),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// "Version 1.0.1 is available": a newer APK has been published. Until the app is on Google
/// Play, phones learn about updates only from this.
class _UpdateBanner extends ConsumerWidget {
  const _UpdateBanner();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final update = ref.watch(appUpdateProvider).value;
    final show = update != null && !ref.watch(updateDismissedProvider);
    final primary = Theme.of(context).colorScheme.primary;

    return AnimatedSize(
      duration: const Duration(milliseconds: 300),
      curve: Curves.easeOutCubic,
      child: !show
          ? const SizedBox(width: double.infinity)
          : Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 4),
              child: Container(
                padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
                decoration: BoxDecoration(color: primary.withValues(alpha: 0.10), borderRadius: BorderRadius.circular(Radii.tile)),
                child: Row(
                  children: [
                    Icon(Icons.system_update_rounded, color: primary),
                    const SizedBox(width: 10),
                    Expanded(child: Text(t.updateAvailable(update.version), style: const TextStyle(fontWeight: FontWeight.w600))),
                    TextButton(onPressed: () => openLink(context, AppRelease.downloadUrl), child: Text(t.updateNow)),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => ref.read(updateDismissedProvider.notifier).dismiss(),
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}

/// Staff and the school's super admin: everything they do is on the website.
class _NoAppRole extends StatelessWidget {
  const _NoAppRole({required this.schoolCode});

  final String schoolCode;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const IconBadge(Icons.computer_rounded, size: 64),
            const SizedBox(height: 16),
            Text(t.noRoleTitle, textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 8),
            Text(t.noRoleBody(ApiConfig.website(schoolCode)), textAlign: TextAlign.center),
          ],
        ),
      ),
    );
  }
}
