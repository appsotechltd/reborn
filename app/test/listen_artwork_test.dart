import 'package:flutter_test/flutter_test.dart';
import 'package:reborn/src/api/api_client.dart';
import 'package:reborn/src/features/listen/listen_controller.dart';

import 'fixtures.dart';

void main() {
  test('Listen artwork is the card picture as a still, or null', () {
    final drawn = sampleCard({
      'image': {
        'url': '/media/images/cards/drawn/x.webp',
        'full_url': '/media/images/cards/drawn/x-full.jpg',
        'still_url': '/media/images/cards/drawn/x.jpg',
        'type': 'drawing',
      },
    });
    expect(
      listenArtUri(drawn).toString(),
      resolveMediaUrl('/media/images/cards/drawn/x.jpg'),
    );
    final photo = sampleCard({
      'image': {'url': 'https://media.example/p.jpg', 'type': 'photo'},
    });
    expect(listenArtUri(photo).toString(), 'https://media.example/p.jpg');
    expect(listenArtUri(sampleCard()), isNull);
  });
}
