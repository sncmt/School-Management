import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/app_update.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/ui.dart';
import '../auth/auth_controller.dart';
import '../language/locale_controller.dart';

/// The Profile tab: who is logged in, the language, the password, the school, the app's
/// version, and logging out.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final t = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(t.logoutConfirm),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t.cancel)),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(t.logout)),
        ],
      ),
    );
    if (ok == true) await ref.read(authProvider.notifier).logout();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = AppLocalizations.of(context);
    final me = ref.watch(authProvider).value?.me;
    final locale = ref.watch(localeProvider) ?? const Locale('bn');
    final error = Theme.of(context).colorScheme.error;
    final muted = context.palette.muted;
    final info = ref.watch(appInfoProvider).value;
    final roles = [
      if (me?.appRoles.contains(Roles.guardian) ?? false) t.guardian,
      if (me?.appRoles.contains(Roles.teacher) ?? false) t.teacher,
    ];

    return Scaffold(
      body: Column(
        children: [
          InkHeader(
            title: me?.fullname ?? t.navProfile,
            subtitle: [?me?.phone, ...roles].join(' · '),
            bottom: me == null
                ? null
                : Padding(
                    padding: const EdgeInsets.only(top: 14),
                    child: CircleAvatar(
                      radius: 28,
                      backgroundColor: Colors.white,
                      child: Text(
                        me.fullname.isEmpty ? '?' : me.fullname.characters.first,
                        style: serif.copyWith(color: context.school.ink, fontSize: 22),
                      ),
                    ),
                  ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                FadeSlideIn(
                  child: Card(
                    child: Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
                          child: Row(
                            children: [
                              const IconBadge(Icons.translate_rounded, size: 40),
                              const SizedBox(width: 14),
                              Expanded(child: Text(t.language, style: Theme.of(context).textTheme.titleSmall)),
                              SegmentedButton<String>(
                                showSelectedIcon: false,
                                style: const ButtonStyle(visualDensity: VisualDensity.compact),
                                segments: const [
                                  ButtonSegment(value: 'bn', label: Text('বাংলা')),
                                  ButtonSegment(value: 'en', label: Text('English')),
                                ],
                                selected: {locale.languageCode},
                                onSelectionChanged: (s) => ref.read(localeProvider.notifier).set(Locale(s.first)),
                              ),
                            ],
                          ),
                        ),
                        if (me?.canChangeOwnPassword ?? false) ...[
                          const Divider(height: 1, indent: 70),
                          ListTile(
                            contentPadding: const EdgeInsets.fromLTRB(16, 6, 12, 6),
                            leading: const IconBadge(Icons.lock_outline_rounded, size: 40),
                            title: Text(t.changePassword),
                            trailing: Icon(Icons.chevron_right_rounded, color: muted),
                            onTap: () => context.push('/settings/password'),
                          ),
                        ],
                        if (me != null) ...[
                          const Divider(height: 1, indent: 70),
                          ListTile(
                            contentPadding: const EdgeInsets.fromLTRB(16, 6, 12, 6),
                            leading: const IconBadge(Icons.domain_rounded, size: 40),
                            title: Text(t.school),
                            subtitle: Text(me.schoolName(Localizations.localeOf(context))),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                // which build this phone runs: the first question when something goes wrong
                if (info != null)
                  FadeSlideIn(
                    index: 1,
                    child: Card(
                      child: ListTile(
                        contentPadding: const EdgeInsets.fromLTRB(16, 6, 12, 6),
                        leading: const IconBadge(Icons.info_outline_rounded, size: 40),
                        title: Text(t.appName),
                        subtitle: Text(t.appVersion(info.version, info.buildNumber)),
                      ),
                    ),
                  ),
                const SizedBox(height: 6),
                FadeSlideIn(
                  index: 2,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(foregroundColor: error),
                    icon: const Icon(Icons.logout_rounded),
                    label: Text(t.logout),
                    onPressed: () => _confirmLogout(context, ref),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
