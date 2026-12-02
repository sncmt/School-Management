import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format.dart';
import '../../core/theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/async_body.dart';
import '../../widgets/attendance_status.dart';
import '../../widgets/ui.dart';
import 'family.dart';
import 'fees.dart';

/// A child's fees, paid and unpaid: the year's totals, then every fee with where it stands.
/// A paid fee opens its receipt; "Pay online" pays what is owed.
class FeesScreen extends ConsumerStatefulWidget {
  const FeesScreen({super.key, required this.childId});

  final String childId;

  @override
  ConsumerState<FeesScreen> createState() => _FeesScreenState();
}

enum _Tab { all, unpaid, paid }

class _FeesScreenState extends ConsumerState<FeesScreen> {
  _Tab _tab = _Tab.all;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final home = ref.watch(familyHomeProvider).value;
    final child = home?.child(widget.childId);
    final value = ref.watch(feeLedgerProvider(widget.childId));
    final ledger = value.value;

    return Scaffold(
      appBar: AppBar(
        title: PageTitle(t.fees, subtitle: child == null ? null : context.pick(child.nameEn, child.nameBn)),
        actions: [
          IconButton(
            icon: const Icon(Icons.receipt_long_rounded),
            tooltip: t.paymentHistory,
            onPressed: () => context.push('/child/${widget.childId}/payments'),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(feeLedgerProvider(widget.childId).future),
        child: AsyncBody(
          value: value,
          onRetry: () => ref.invalidate(feeLedgerProvider(widget.childId)),
          builder: (ledger) {
            // owed first (oldest first), then months to come, then paid (latest first)
            final owed = ledger.fees.where((f) => !f.isPaid && !f.upcoming).toList();
            final coming = ledger.fees.where((f) => !f.isPaid && f.upcoming).toList();
            final paid = ledger.fees.where((f) => f.isPaid).toList().reversed.toList();
            final shown = switch (_tab) {
              _Tab.all => [...owed, ...coming, ...paid],
              _Tab.unpaid => owed,
              _Tab.paid => paid,
            };
            final hasDue = (double.tryParse(ledger.due) ?? 0) > 0;

            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        StatRow(
                          stats: [
                            (value: context.money(ledger.payable), label: t.thisYear, color: null),
                            (value: context.money(ledger.paid), label: t.feePaid, color: AttendanceStatus.present.color),
                            (value: context.money(ledger.due), label: t.feeUnpaid, color: hasDue ? AttendanceStatus.absent.color : null),
                          ],
                        ),
                        const SizedBox(height: 14),
                        _PaidBar(payable: ledger.payable, paid: ledger.paid),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                SegmentedButton<_Tab>(
                  showSelectedIcon: false,
                  segments: [
                    ButtonSegment(value: _Tab.all, label: Text(t.all)),
                    ButtonSegment(value: _Tab.unpaid, label: Text('${t.feeUnpaid} · ${context.number(owed.length)}')),
                    ButtonSegment(value: _Tab.paid, label: Text('${t.feePaid} · ${context.number(paid.length)}')),
                  ],
                  selected: {_tab},
                  onSelectionChanged: (s) => setState(() => _tab = s.first),
                ),
                const SizedBox(height: 12),
                if (shown.isEmpty)
                  EmptyState(icon: Icons.request_quote_outlined, message: _tab == _Tab.unpaid ? t.noDues : t.noFees)
                else
                  Card(
                    child: Column(
                      children: [
                        for (final (i, fee) in shown.indexed) ...[
                          if (i > 0) const Divider(height: 1, indent: 62),
                          _FeeRow(childId: widget.childId, fee: fee),
                        ],
                      ],
                    ),
                  ),
              ],
            );
          },
        ),
      ),
      bottomNavigationBar: ledger != null && (double.tryParse(ledger.due) ?? 0) > 0 && (home?.onlinePayment ?? false) && _tab != _Tab.paid
          ? ActionBar(
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(t.feeUnpaid, style: TextStyle(color: context.palette.muted, fontSize: 12)),
                        Text(
                          context.money(ledger.due),
                          style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AttendanceStatus.absent.color),
                        ),
                      ],
                    ),
                  ),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size(0, 48), padding: const EdgeInsets.symmetric(horizontal: 20)),
                    icon: const Icon(Icons.account_balance_wallet_rounded),
                    label: Text(t.payOnline),
                    onPressed: () => context.push('/child/${widget.childId}/pay'),
                  ),
                ],
              ),
            )
          : null,
    );
  }
}

/// How much of the year is paid, in green over the unpaid red.
class _PaidBar extends StatelessWidget {
  const _PaidBar({required this.payable, required this.paid});

  final String payable;
  final String paid;

  @override
  Widget build(BuildContext context) {
    final total = double.tryParse(payable) ?? 0;
    final share = total <= 0 ? 1.0 : ((double.tryParse(paid) ?? 0) / total).clamp(0.0, 1.0);
    return ClipRRect(
      borderRadius: BorderRadius.circular(4),
      child: LinearProgressIndicator(
        value: share,
        minHeight: 8,
        color: AttendanceStatus.present.color,
        backgroundColor: AttendanceStatus.absent.color.withValues(alpha: 0.15),
      ),
    );
  }
}

class _FeeRow extends StatelessWidget {
  const _FeeRow({required this.childId, required this.fee});

  final String childId;
  final FeeItem fee;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final muted = context.palette.muted;
    final last = fee.payments.lastOrNull;

    final (IconData icon, Color color, String status) = switch (fee) {
      FeeItem(status: 'WAIVED') => (Icons.remove_done_rounded, muted, t.feeWaived),
      FeeItem(isPaid: true) => (Icons.check_rounded, AttendanceStatus.present.color, t.feePaid),
      FeeItem(upcoming: true) => (Icons.event_rounded, muted, t.feeUpcoming),
      FeeItem(status: 'PARTIAL') => (Icons.hourglass_bottom_rounded, AttendanceStatus.late.color, t.feePartlyPaid),
      _ => (Icons.schedule_rounded, AttendanceStatus.absent.color, t.feeUnpaid),
    };

    final note = switch (fee) {
      FeeItem(status: 'WAIVED') => fee.academicYear ?? '',
      FeeItem(isPaid: true) when last != null => t.feePaidOn(context.date(last.paidAt), last.receiptNo),
      FeeItem(status: 'PARTIAL') => t.feePartNote(context.money(fee.paid), context.money(fee.due)),
      _ when fee.dueDate != null => t.feeDueOn(context.day(fee.dueDate!)),
      _ => fee.academicYear ?? '',
    };

    return InkWell(
      // a paid fee opens the receipt that paid it last
      onTap: last == null ? null : () => context.push('/child/$childId/payments/${last.id}'),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(color: color.withValues(alpha: 0.12), shape: BoxShape.circle),
              child: Icon(icon, size: 19, color: color),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(feeLabel(context, fee.nameEn, fee.nameBn, fee.month, fee.year, fee.description), style: Theme.of(context).textTheme.titleSmall),
                  if (note.isNotEmpty) Text(note, style: TextStyle(color: muted, fontSize: 12.5)),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(context.money(fee.payable), style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 3),
                Pill(status, color: color),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// "Tuition fee · Oct 2026", or the fee's own description for a one-time fee.
String feeLabel(BuildContext context, String? nameEn, String? nameBn, int? month, int? year, String? description) {
  final name = context.pick(nameEn, nameBn);
  final detail = month != null && year != null ? context.feeMonth(month, year) : description;
  return detail == null || detail.isEmpty ? name : '$name · $detail';
}
