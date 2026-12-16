import 'package:audio_service/audio_service.dart';
import 'package:flutter/foundation.dart';

import '../../api/api_client.dart';
import 'listen_audio.dart';

/// The Reborn mark, shown as the notification and lock-screen artwork for a
/// card with no picture. Served by the website so it can change without an
/// app release; the system downloads it once and keeps it.
final Uri kListenArtworkUri = Uri.parse('$webBaseUrl/listen-artwork.png');

/// Listen mode's lock-screen, notification and headphone controls, on
/// audio_service. Start it once with [AudioServiceListenSession.start].
class AudioServiceListenSession extends BaseAudioHandler
    with SeekHandler
    implements ListenMediaSession {
  AudioServiceListenSession._();

  ListenMediaControls? _controls;

  /// Starts the background service. Returns null when it can't start (e.g.
  /// an unsupported platform): Listen mode then plays in the app only.
  static Future<AudioServiceListenSession?> start() async {
    try {
      final session = await AudioService.init(
        builder: AudioServiceListenSession._,
        config: const AudioServiceConfig(
          androidNotificationChannelId: 'com.appsotech.reborn.listen',
          androidNotificationChannelName: 'Listen mode',
          // Stays on the launcher icon so this file can ship in a Shorebird
          // patch to 1.0.0+2, which has no drawable/ic_stat_reborn. Switch to
          // 'drawable/ic_stat_reborn' (white R + flame) in the next full release.
          androidNotificationIcon: 'mipmap/ic_launcher',
          androidNotificationOngoing: true,
          // Hand Listen mode to the 10 s back button on headphones and the
          // lock screen's seek buttons.
          rewindInterval: Duration(seconds: 10),
          fastForwardInterval: Duration(seconds: 10),
        ),
        // Never hold up the app's start for it.
      ).timeout(const Duration(seconds: 5));
      return session;
    } catch (e) {
      debugPrint('Listen mode: no media session ($e)');
      return null;
    }
  }

  @override
  void bind(ListenMediaControls controls) => _controls = controls;

  @override
  void setItem({
    required String id,
    required String title,
    required String subtitle,
    Duration? duration,
    Uri? artUri,
  }) {
    mediaItem.add(
      MediaItem(
        id: id,
        title: title,
        artist: subtitle,
        album: 'Reborn',
        duration: duration,
        artUri: artUri ?? kListenArtworkUri,
      ),
    );
  }

  @override
  void setPlayback({
    required bool playing,
    required bool loading,
    required Duration position,
    required double speed,
  }) {
    playbackState.add(
      playbackState.value.copyWith(
        controls: [
          MediaControl.skipToPrevious,
          playing ? MediaControl.pause : MediaControl.play,
          MediaControl.skipToNext,
        ],
        systemActions: const {
          MediaAction.seek,
          MediaAction.seekForward,
          MediaAction.seekBackward,
          MediaAction.rewind,
        },
        androidCompactActionIndices: const [0, 1, 2],
        processingState: loading
            ? AudioProcessingState.loading
            : AudioProcessingState.ready,
        playing: playing,
        updatePosition: position,
        speed: speed,
      ),
    );
  }

  @override
  void clear() {
    playbackState.add(
      playbackState.value.copyWith(
        processingState: AudioProcessingState.idle,
        playing: false,
      ),
    );
    mediaItem.add(null);
  }

  // ---- From the lock screen, notification and headphones ----

  @override
  Future<void> play() async => _controls?.play();

  @override
  Future<void> pause() async => _controls?.pause();

  @override
  Future<void> skipToNext() async => _controls?.next();

  @override
  Future<void> skipToPrevious() async => _controls?.previous();

  @override
  Future<void> seek(Duration position) async => _controls?.seek(position);

  @override
  Future<void> stop() async {
    await _controls?.stop();
    await super.stop();
  }
}
