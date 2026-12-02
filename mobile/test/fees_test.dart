import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:sncmt/features/guardian/fees.dart';

// GET /family/fees as the server sends it (FamilyService.getFees): money as "1234.50" strings,
// months as numbers, a fee type with only a Bangla name, a partly paid fee, a fee paid by two
// receipts, and next month's fee not owed yet.
const _ledger = '''
{
  "totals": { "payable": "4700.00", "paid": "2400.00", "due": "1500.00" },
  "fees": [
    { "id": "f1", "month": 11, "year": 2026, "description": null, "feeType": { "nameEn": "Tuition fee", "nameBn": "বেতন" },
      "academicYear": { "id": "y1", "name": "2026" }, "status": "PAID", "upcoming": false, "dueDate": "2026-11-10",
      "payable": "1200.00", "discount": "0.00", "paid": "1200.00", "due": "0.00",
      "payments": [
        { "id": "p1", "receiptNo": "R-0031", "paidAt": "2026-11-04T05:00:00.000Z", "amount": "700.00" },
        { "id": "p2", "receiptNo": "R-0035", "paidAt": "2026-11-09T05:00:00.000Z", "amount": "500.00" }
      ] },
    { "id": "f2", "month": null, "year": null, "description": "Science lab", "feeType": { "nameEn": null, "nameBn": "ল্যাব ফি" },
      "academicYear": { "id": "y1", "name": "2026" }, "status": "PARTIAL", "upcoming": false, "dueDate": null,
      "payable": "500.00", "discount": "0.00", "paid": "200.00", "due": "300.00",
      "payments": [ { "id": "p3", "receiptNo": "R-0040", "paidAt": "2026-11-20T05:00:00.000Z", "amount": "200.00" } ] },
    { "id": "f3", "month": 12, "year": 2026, "description": null, "feeType": { "nameEn": "Tuition fee", "nameBn": "বেতন" },
      "academicYear": { "id": "y1", "name": "2026" }, "status": "UNPAID", "upcoming": false, "dueDate": "2026-12-10",
      "payable": "1200.00", "discount": "0.00", "paid": "0.00", "due": "1200.00", "payments": [] },
    { "id": "f4", "month": 1, "year": 2027, "description": null, "feeType": { "nameEn": "Tuition fee", "nameBn": "বেতন" },
      "academicYear": { "id": "y2", "name": "2027" }, "status": "UNPAID", "upcoming": true, "dueDate": null,
      "payable": "1800.00", "discount": "0.00", "paid": "1000.00", "due": "800.00", "payments": [] }
  ]
}
''';

void main() {
  test('the fees screen reads every kind of fee', () {
    final ledger = FeeLedger.fromJson(jsonDecode(_ledger) as Map<String, dynamic>);
    expect(ledger.due, '1500.00');
    expect(ledger.fees.map((f) => f.status), ['PAID', 'PARTIAL', 'UNPAID', 'UNPAID']);
    expect(ledger.fees.map((f) => f.isPaid), [true, false, false, false]);
    expect(ledger.fees.first.payments.last.receiptNo, 'R-0035');
    expect(ledger.fees[1].nameEn, isNull);
    expect(ledger.fees[1].month, isNull);
    expect(ledger.fees.last.upcoming, isTrue);
  });
}
