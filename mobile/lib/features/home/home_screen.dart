import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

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

/// The guardian or teacher home, by the active role, under a panel in the school's colour: the
/// school, a greeting, and for someone with both roles the switch between them. Messages,
/// notices and the profile are on the bottom bar (AppShell).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authProvider).value;
    final me = auth?.me;
    if (me == null) return const SizedBox.shrink();
    final role = auth!.activeRole;
    final school = ref.watch(schoolProvider);

    // white status-bar icons over the panel
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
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

/// The school's panel: its logo and whole name, the gold mark, "Good morning" and the user's
/// name; the role switch at its foot.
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

    return Container(
      width: double.infinity,
      color: context.school.ink,
      padding: EdgeInsets.fromLTRB(20, top + 14, 20, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                padding: const EdgeInsets.all(5),
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white.withValues(alpha: 0.18), width: 3, strokeAlign: BorderSide.strokeAlignOutside),
                ),
                child: ClipOval(child: SchoolLogo(url: logo, size: 34)),
              ),
              const SizedBox(width: 12),
              // the whole name: it wraps, never "…"
              Expanded(
                child: Text(
                  me.schoolName(Localizations.localeOf(context)),
                  style: serif.copyWith(color: Colors.white, fontSize: 17, height: 1.25),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          const GoldMark(),
          const SizedBox(height: 8),
          Text(greeting(t), style: TextStyle(color: Colors.white.withValues(alpha: 0.78), fontSize: 14)),
          Text(
            me.fullname,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: serif.copyWith(color: Colors.white, fontSize: 26, height: 1.2, letterSpacing: -0.2),
          ),
          if (me.appRoles.length > 1) ...[
            const SizedBox(height: 14),
            _RoleSwitch(
              selected: role,
              options: [(Roles.guardian, t.guardian), (Roles.teacher, t.teacher)],
              onChanged: onRole,
            ),
          ],
        ],
      ),
    );
  }
}

/// Guardian | Teacher, on the school's colour: the chosen one white.
class _RoleSwitch extends StatelessWidget {
  const _RoleSwitch({required this.selected, required this.options, required this.onChanged});

  final String? selected;
  final List<(String, String)> options;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final ink = context.school.ink;
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(Radii.control)),
      child: Row(
        children: [
          for (final (value, label) in options)
            Expanded(
              child: Semantics(
                selected: value == selected,
                button: true,
                child: Material(
                  color: value == selected ? Colors.white : Colors.transparent,
                  borderRadius: BorderRadius.circular(Radii.control - 2),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(Radii.control - 2),
                    onTap: value == selected ? null : () => onChanged(value),
                    child: SizedBox(
                      height: 40,
                      child: Center(
                        child: Text(
                          label,
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            fontSize: 14.5,
                            color: value == selected ? ink : Colors.white.withValues(alpha: 0.85),
                          ),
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
