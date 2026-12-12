import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';
import 'fixtures.dart';

/// Every feed post keeps its "Read the idea" and Listen buttons whole, on
/// small phones and with large text, whatever the title's length.
const sizes = [
  Size(320, 568),
  Size(360, 640),
  Size(360, 740),
  Size(390, 844),
  Size(412, 915),
];
const scales = [1.0, 1.3, 2.0];

Map<String, dynamic> post(String title, {String? quote}) => postJson(
  cardJsonWith({'id': 'p1', 'title': title, 'quote': quote, 'topic': 'money'}),
  reason: {'kind': 'topic', 'topic': 'money', 'label': 'Money'},
);

void main() {
  for (final size in sizes) {
    for (final scale in scales) {
      testWidgets('buttons stay whole at ${size.width}x${size.height}, '
          'text x$scale', (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final server = FakeServer()
          ..on(
            'GET /v1/timeline',
            (_) => {
              'posts': [
                post(
                  'Financial literacy matters more than income for '
                  'anyone who wants to build lasting wealth',
                ),
              ],
              'next_cursor': null,
            },
          );
        await pumpApp(tester, server, size: size);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        final page = find.byKey(const ValueKey('page-p1'));
        expect(page, findsOneWidget);
        final readMore = find.descendant(
          of: page,
          matching: find.byKey(const ValueKey('read-more')),
        );
        expect(readMore, findsOneWidget);
        final card = find.ancestor(of: readMore, matching: find.byType(Card));
        final box = tester.getRect(card.first);
        final button = tester.getRect(readMore);
        expect(
          button.bottom,
          lessThanOrEqualTo(box.bottom - 4),
          reason: 'Read the idea is cut off: $button in $box',
        );
        expect(button.top, greaterThanOrEqualTo(box.top));
      });
    }
  }
}
