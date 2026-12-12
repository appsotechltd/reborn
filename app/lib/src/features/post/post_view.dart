import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../api/api_client.dart';
import '../../api/models.dart';
import '../../data/providers.dart';
import '../../theme.dart';
import '../../widgets/common.dart';
import '../../widgets/polish.dart';
import '../card/card_view.dart';
import '../card/explainer_player.dart';
import '../card/illustrated_video_player.dart';
import '../gifts/gift_sheet.dart';
import '../listen/listen_controller.dart';
import '../stashes/stash_picker.dart';
import 'post_store.dart';
import 'share.dart';

/// A post: the card (with its credit, licence link and any health disclaimer)
/// plus reactions, favourite, comments, share and gift. Used in the timeline
/// and on the card screen.
///
/// In the [feed], a card with a designed picture post and no video shows as
/// an image post: the picture (tap to open the card) instead of the card's
/// text, with "Read the idea" and Listen under it.
class PostView extends ConsumerWidget {
  const PostView({
    super.key,
    required this.post,
    this.showReason = false,
    this.label,
    this.feed = false,
  });

  final Post post;

  /// Shows why the post is in the timeline ("From Meditations").
  final bool showReason;
  final String? label;

  /// In the timeline (not the card screen).
  final bool feed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = watchPost(ref, post);
    final reason = p.reason;
    final picture = feed ? feedPostImage(p.card) : null;
    if (picture != null) {
      final card = p.card;
      void open() => openPostCard(context, card);
      final disclaimer =
          card.disclaimer ?? (card.health ? kHealthDisclaimerFallback : null);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showReason && reason != null) PostReasonLine(reason: reason),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
            child: PostPicture(
              card: card,
              image: picture,
              // Never taller than most of the window.
              maxHeight: MediaQuery.sizeOf(context).height * 0.8,
              onTap: open,
            ),
          ),
          if (disclaimer != null) _HealthNote(text: disclaimer),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 16, 0),
            child: _ReadAndListen(card: card, onRead: open),
          ),
          PostActionBar(post: p),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showReason && reason != null) PostReasonLine(reason: reason),
        IdeaCardView(
          card: p.card,
          label: label,
          showShare: false,
          byline: AuthorByline.inline(card: p.card),
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 8),
        ),
        PostActionBar(post: p),
      ],
    );
  }
}

/// A post filling one page of the swipe feed, with no scrolling inside it:
/// optional [header] widgets, then a preview of the card cut to fit the
/// page (topic, title, source and as much of the body as fits) with a
/// "Read more" button that opens the full card screen. The action bar stays
/// pinned at the bottom so reacting, favouriting, comments and share are
/// always in reach, and every drag goes to the feed.
class SwipePostPage extends ConsumerWidget {
  const SwipePostPage({
    super.key,
    required this.post,
    this.header = const [],
    this.footer,
  });

  final Post post;
  final List<Widget> header;

  /// Under the action bar, e.g. a swipe hint on the first page.
  final Widget? footer;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = watchPost(ref, post);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: HeaderOrDrop(
              header: header,
              child: Card(
                margin: EdgeInsets.zero,
                clipBehavior: Clip.antiAlias,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(24),
                  side: BorderSide(
                    color: Theme.of(context).brightness == Brightness.dark
                        ? const Color(0x10F2E8D8)
                        : Candlelight.of(context).line,
                  ),
                ),
                child: _FitAtLeast(minHeight: 240, child: PostPreview(post: p)),
              ),
            ),
          ),
        ),
        PostActionBar(post: p),
        ?footer,
      ],
    );
  }
}

/// Opens the full card screen, as "Read the idea" does.
void openPostCard(BuildContext context, IdeaCard card) =>
    context.push('/cards/${Uri.encodeComponent(card.id)}', extra: card);

/// The designed picture a feed post shows instead of its text: the card's
/// [IdeaCard.postImage] when it has no video (an explainer or a member's
/// illustrated video plays instead), else null.
PostImage? feedPostImage(IdeaCard card) =>
    card.explainer == null && card.video == null ? card.postImage : null;

/// An image post's picture at its own aspect ratio, scaled down to fit
/// [maxHeight] and the height it's offered, on the dark backdrop the
/// pictures are made for. Tapping it opens the card.
class PostPicture extends StatelessWidget {
  const PostPicture({
    super.key,
    required this.card,
    required this.image,
    this.maxHeight,
    this.onTap,
  });

  final IdeaCard card;
  final PostImage image;
  final double? maxHeight;
  final VoidCallback? onTap;

  static const _backdrop = Color(0xFF14110E);

  @override
  Widget build(BuildContext context) {
    final alt = image.alt.trim();
    final label = alt.isNotEmpty ? alt : card.title;
    return LayoutBuilder(
      builder: (context, c) {
        final ratio = image.aspectRatio;
        var limit = c.maxHeight;
        final cap = maxHeight;
        if (cap != null && cap < limit) limit = cap;
        var width = c.maxWidth;
        var height = width / ratio;
        if (height > limit) {
          height = limit;
          width = height * ratio;
        }
        return Center(
          child: SizedBox(
            width: width,
            height: height,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: Semantics(
                key: const ValueKey('post-image'),
                container: true,
                image: true,
                button: onTap != null,
                label: label,
                onTap: onTap,
                excludeSemantics: true,
                child: Material(
                  color: _backdrop,
                  child: InkWell(
                    onTap: onTap,
                    child: Image.network(
                      resolveMediaUrl(image.url),
                      fit: BoxFit.contain,
                      excludeFromSemantics: true,
                      errorBuilder: (_, _, _) => const SizedBox.shrink(),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The "Read the idea" button under an image post, as on text posts.
class _ReadTheIdea extends StatelessWidget {
  const _ReadTheIdea({required this.card, required this.onPressed});
  final IdeaCard card;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => FilledButton(
    key: const ValueKey('read-more'),
    onPressed: onPressed,
    style: FilledButton.styleFrom(minimumSize: const Size(0, 46)),
    child: Text('Read the idea', semanticsLabel: 'Read more: ${card.title}'),
  );
}

/// "Read the idea" beside Listen. When the row is too narrow for both
/// labels on one line (a small phone, large text), Listen becomes just its
/// headphones icon; narrower still, the two stack.
class _ReadAndListen extends StatelessWidget {
  const _ReadAndListen({required this.card, required this.onRead});
  final IdeaCard card;
  final VoidCallback onRead;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      final style = Theme.of(context).textTheme.labelLarge;
      final scaler = MediaQuery.textScalerOf(context);
      double text(String s) {
        final p = TextPainter(
          text: TextSpan(text: s, style: style),
          textDirection: TextDirection.ltr,
          textScaler: scaler,
          maxLines: 1,
        )..layout();
        final w = p.width;
        p.dispose();
        return w;
      }

      // Button padding (24 a side), Listen's icon and its gap, the row gap.
      final read = text('Read the idea') + 50;
      final listen = text('Listen') + 50 + 27;
      final button = _ReadTheIdea(card: card, onPressed: onRead);
      if (c.maxWidth >= read + 10 + listen) {
        return Row(
          children: [
            Expanded(child: button),
            const SizedBox(width: 10),
            _ListenPostButton(card: card),
          ],
        );
      }
      if (c.maxWidth >= read + 10 + 56) {
        return Row(
          children: [
            Expanded(child: button),
            const SizedBox(width: 10),
            _ListenPostButton(card: card, iconOnly: true),
          ],
        );
      }
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          button,
          const SizedBox(height: 8),
          _ListenPostButton(card: card),
        ],
      );
    },
  );
}

/// Lays out [header] above [child] (which takes the rest), leaving the
/// header out when the space left under it would be less than [minChild]:
/// on a short screen or with large text the post keeps the room.
class HeaderOrDrop extends StatelessWidget {
  const HeaderOrDrop({
    super.key,
    required this.header,
    required this.child,
    this.minChild = 360,
  });

  final List<Widget> header;
  final Widget child;
  final double minChild;

  @override
  Widget build(BuildContext context) {
    if (header.isEmpty) return child;
    return LayoutBuilder(
      builder: (context, c) {
        final room = c.maxHeight - minChild;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: room > 0 ? room : 0),
              child: _DropIfTaller(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: header,
                ),
              ),
            ),
            Expanded(child: child),
          ],
        );
      },
    );
  }
}

/// Its child at its natural height, or nothing at all (not laid out short,
/// not painted, not read out) when that's taller than the room given.
class _DropIfTaller extends SingleChildRenderObjectWidget {
  const _DropIfTaller({required Widget super.child});

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderDropIfTaller();
}

class _RenderDropIfTaller extends RenderProxyBox {
  bool _shown = true;

  @override
  void performLayout() {
    final child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    child.layout(
      BoxConstraints(
        minWidth: constraints.minWidth,
        maxWidth: constraints.maxWidth,
      ),
      parentUsesSize: true,
    );
    _shown = child.size.height <= constraints.maxHeight;
    size = constraints.constrain(
      Size(child.size.width, _shown ? child.size.height : 0),
    );
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    if (_shown) super.paint(context, offset);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      _shown && super.hitTestChildren(result, position: position);

  @override
  void visitChildrenForSemantics(RenderObjectVisitor visitor) {
    if (_shown) super.visitChildrenForSemantics(visitor);
  }
}

/// A post's health note, cut to two lines.
class _HealthNote extends StatelessWidget {
  const _HealthNote({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    key: const ValueKey('preview-disclaimer'),
    padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          Icons.health_and_safety_outlined,
          size: 16,
          color: Candlelight.of(context).amberText,
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            text,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ),
      ],
    ),
  );
}

/// Gives [child] the height it's offered, but never less than [minHeight]
/// (clipped at the top then, keeping the buttons at the bottom in view), so
/// a crowded first page can't overflow.
class _FitAtLeast extends StatelessWidget {
  const _FitAtLeast({required this.minHeight, required this.child});
  final double minHeight;
  final Widget child;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      if (c.maxHeight >= minHeight) return child;
      return ClipRect(
        child: OverflowBox(
          alignment: Alignment.bottomCenter,
          minHeight: minHeight,
          maxHeight: minHeight,
          child: child,
        ),
      );
    },
  );
}

/// The swipe-feed preview of a post: a cover (the card's picture, or its
/// quote on a warm panel) with the topic on it, then why it's here, the
/// title, source, the body cut to the lines that fit, any health note, and
/// "Read the idea" beside Listen. A video post shows its video instead of
/// the cover. An image post shows just its picture (the title is in it),
/// scaled to fit the page.
class PostPreview extends ConsumerWidget {
  const PostPreview({super.key, required this.post});
  final Post post;

  void _open(BuildContext context) => openPostCard(context, post.card);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final card = post.card;
    final reason = post.reason;
    final topicName = ref.watch(topicNamesProvider)[card.topic] ?? card.topic;
    final body = card.body
        .split(RegExp(r'\n\s*\n'))
        .map((p) => p.trim())
        .where((p) => p.isNotEmpty)
        .join('\n\n');
    final disclaimer =
        card.disclaimer ?? (card.health ? kHealthDisclaimerFallback : null);
    final explainer = card.explainer;
    final illustrated = explainer == null ? card.video : null;
    final video = explainer ?? illustrated;
    final picture = feedPostImage(card);

    if (picture != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (reason != null) PostReasonLine(reason: reason),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: PostPicture(
                card: card,
                image: picture,
                onTap: () => _open(context),
              ),
            ),
          ),
          if (disclaimer != null) _HealthNote(text: disclaimer),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 20, 18),
            child: _ReadAndListen(card: card, onRead: () => _open(context)),
          ),
        ],
      );
    }

    final title = Text(
      card.title,
      key: const ValueKey('preview-title'),
      maxLines: video == null ? 3 : 2,
      overflow: TextOverflow.ellipsis,
      style: video == null
          ? theme.textTheme.headlineSmall?.copyWith(
              fontSize: 25,
              height: 1.16,
              letterSpacing: -0.3,
            )
          : theme.textTheme.titleLarge,
    );
    final buttons = _ReadAndListen(card: card, onRead: () => _open(context));

    // The buttons are pinned under the rest, which is fitted into what's
    // left: the cover (or video) gives way first, shrinking and then
    // stepping aside, so on a short screen or with large text the title and
    // "Read the idea" stay whole instead of being cut off at the bottom.
    final Widget upper;
    if (video == null) {
      upper = _PreviewFit(
        // A quarter of a tall screen at most.
        mediaCap: (MediaQuery.sizeOf(context).height * 0.25).clamp(
          110.0,
          230.0,
        ),
        mediaMin: 96,
        minFill: _minBodyHeight(context, theme),
        media: PostCover(card: card, topic: topicName),
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (reason != null) PostReasonLine(reason: reason),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 0),
              child: title,
            ),
            AuthorByline(card: card),
          ],
        ),
        fill: Padding(
          padding: const EdgeInsets.fromLTRB(20, 6, 20, 0),
          child: _FittedBody(text: body, style: _bodyStyle(theme)),
        ),
      );
    } else {
      upper = _PreviewFit(
        mediaMin: 80,
        looseMedia: true,
        lead: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (reason != null) PostReasonLine(reason: reason),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
              child: Align(
                alignment: Alignment.centerLeft,
                child: CategoryTag(topicName),
              ),
            ),
          ],
        ),
        media: Padding(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 0),
          child: LayoutBuilder(
            builder: (context, c) => explainer != null
                ? ExplainerPlayer(
                    explainer: explainer,
                    title: card.title,
                    autoplayId: card.id,
                    maxHeight: c.maxHeight,
                  )
                : Center(
                    child: IllustratedVideoPlayer(
                      video: illustrated!,
                      title: card.title,
                      maxHeight: c.maxHeight,
                    ),
                  ),
          ),
        ),
        content: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 0),
              child: title,
            ),
            AuthorByline(card: card),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(child: upper),
        if (disclaimer != null) _HealthNote(text: disclaimer),
        // The full card always has more than the preview (the "Apply it"
        // step, any quote, the full credit), so a text post always offers
        // it; a video post when there's text to read.
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 18),
          child: video == null || body.isNotEmpty
              ? buttons
              : Align(
                  alignment: Alignment.centerLeft,
                  child: _ListenPostButton(card: card),
                ),
        ),
      ],
    );
  }

  static TextStyle? _bodyStyle(ThemeData theme) =>
      theme.textTheme.bodyLarge?.copyWith(fontSize: 16, height: 1.55);

  /// Two lines of the body (and its top gap), so the cover gives way
  /// before the idea's first lines do.
  static double _minBodyHeight(BuildContext context, ThemeData theme) {
    final style = _bodyStyle(theme);
    final size = MediaQuery.textScalerOf(context).scale(style?.fontSize ?? 16);
    return 6 + 2 * size * (style?.height ?? 1.55);
  }
}

/// Lays out a preview's upper part in the height it's given, top to bottom:
/// [lead], [media], [content], then [fill] in what's left. [lead] and
/// [content] keep their natural height; [media] takes up to [mediaCap] of
/// the rest after leaving [minFill] for [fill], and is dropped when that's
/// under [mediaMin]. With [looseMedia] it may be shorter (a video keeping
/// its shape). Anything still too tall is clipped at the bottom, never
/// pushing what's below the preview out of view.
class _PreviewFit extends StatelessWidget {
  const _PreviewFit({
    this.lead,
    required this.media,
    required this.content,
    this.fill,
    this.mediaCap = double.infinity,
    this.mediaMin = 0,
    this.minFill = 0,
    this.looseMedia = false,
  });

  final Widget? lead;
  final Widget media;
  final Widget content;
  final Widget? fill;
  final double mediaCap;
  final double mediaMin;
  final double minFill;
  final bool looseMedia;

  @override
  Widget build(BuildContext context) => ClipRect(
    child: CustomMultiChildLayout(
      delegate: _PreviewFitDelegate(
        mediaCap: mediaCap,
        mediaMin: mediaMin,
        minFill: fill == null ? 0 : minFill,
        looseMedia: looseMedia,
      ),
      children: [
        if (lead != null) LayoutId(id: _Slot.lead, child: lead!),
        LayoutId(
          id: _Slot.media,
          child: ClipRect(key: const ValueKey('preview-media'), child: media),
        ),
        LayoutId(id: _Slot.content, child: content),
        if (fill != null) LayoutId(id: _Slot.fill, child: fill!),
      ],
    ),
  );
}

enum _Slot { lead, media, content, fill }

class _PreviewFitDelegate extends MultiChildLayoutDelegate {
  _PreviewFitDelegate({
    required this.mediaCap,
    required this.mediaMin,
    required this.minFill,
    required this.looseMedia,
  });

  final double mediaCap;
  final double mediaMin;
  final double minFill;
  final bool looseMedia;

  @override
  void performLayout(Size size) {
    final w = size.width;
    final natural = BoxConstraints(minWidth: w, maxWidth: w);
    final lead = hasChild(_Slot.lead)
        ? layoutChild(_Slot.lead, natural).height
        : 0.0;
    final content = layoutChild(_Slot.content, natural).height;
    final room = size.height - lead - content - minFill;
    var media = room < mediaCap ? room : mediaCap;
    if (media < mediaMin || media <= 0) media = 0;
    final mediaSize = layoutChild(
      _Slot.media,
      looseMedia && media > 0
          ? BoxConstraints(minWidth: w, maxWidth: w, maxHeight: media)
          : BoxConstraints.tightFor(width: w, height: media),
    );
    var y = 0.0;
    if (hasChild(_Slot.lead)) {
      positionChild(_Slot.lead, Offset.zero);
      y += lead;
    }
    positionChild(_Slot.media, Offset(0, y));
    y += mediaSize.height;
    positionChild(_Slot.content, Offset(0, y));
    y += content;
    if (hasChild(_Slot.fill)) {
      final left = size.height - y;
      layoutChild(
        _Slot.fill,
        BoxConstraints.tightFor(width: w, height: left > 0 ? left : 0),
      );
      positionChild(_Slot.fill, Offset(0, y));
    }
  }

  @override
  bool shouldRelayout(_PreviewFitDelegate old) =>
      old.mediaCap != mediaCap ||
      old.mediaMin != mediaMin ||
      old.minFill != minFill ||
      old.looseMedia != looseMedia;
}

/// The body cut to the whole lines that fit the height it's given, ending
/// in an ellipsis when it's cut.
class _FittedBody extends StatelessWidget {
  const _FittedBody({required this.text, this.style});
  final String text;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, c) {
      if (text.isEmpty) return const SizedBox.shrink();
      final painter = TextPainter(
        text: TextSpan(text: text, style: style),
        textDirection: Directionality.of(context),
        textScaler: MediaQuery.textScalerOf(context),
      )..layout(maxWidth: c.maxWidth);
      var lines = 0;
      var used = 0.0;
      for (final m in painter.computeLineMetrics()) {
        if (used + m.height > c.maxHeight) break;
        used += m.height;
        lines++;
      }
      painter.dispose();
      if (lines == 0) return const SizedBox.shrink();
      return Text(
        text,
        key: const ValueKey('preview-body'),
        maxLines: lines,
        overflow: TextOverflow.ellipsis,
        style: style,
      );
    },
  );
}

/// The small "why you're seeing this" line above a timeline post.
class PostReasonLine extends StatelessWidget {
  const PostReasonLine({super.key, required this.reason});
  final PostReason reason;

  IconData get _icon => switch (reason.kind) {
    'source' => Icons.menu_book_outlined,
    'author' => Icons.person_outline,
    'writer' => Icons.edit_note,
    'favorite' => Icons.favorite_border,
    'topic' => Icons.tag,
    _ => Icons.auto_awesome_outlined,
  };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = theme.colorScheme.onSurfaceVariant;
    return Padding(
      key: const ValueKey('post-reason'),
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
      child: Row(
        children: [
          Icon(_icon, size: 14, color: color),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              reason.text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelMedium?.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

/// "Meditations · Marcus Aurelius": the book opens the source screen and
/// each author name opens the author screen. A card a member wrote reads
/// "by `name`" instead, opening their profile.
class AuthorByline extends StatelessWidget {
  const AuthorByline({super.key, required this.card}) : inline = false;

  /// Inside already padded content (the card page): the names line up with
  /// the text above, their tap targets reaching into the margin.
  const AuthorByline.inline({super.key, required this.card}) : inline = true;

  final IdeaCard card;
  final bool inline;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final style = theme.textTheme.bodySmall?.copyWith(
      color: theme.colorScheme.primary,
      fontWeight: FontWeight.w600,
    );
    final source = card.source;
    final writer = card.author;
    // The links' own padding spaces the dot.
    final dot = Text('·', style: theme.textTheme.bodySmall);
    final links = <Widget>[
      if (writer != null)
        _Link(
          key: const ValueKey('card-writer'),
          text: 'by ${writer.name}',
          style: style,
          onTap: writer.handle.isEmpty
              ? null
              : () => context.push(
                  '/users/${Uri.encodeComponent(writer.handle)}',
                ),
        ),
      if (writer == null) ...[
        if (source.title.isNotEmpty)
          _Link(
            text: source.title,
            style: style,
            onTap: source.id.isEmpty
                ? null
                : () => context.push(
                    '/sources/${Uri.encodeComponent(source.id)}',
                  ),
          ),
        for (final a in source.authors)
          _Link(
            key: ValueKey('author-$a'),
            text: a,
            style: style,
            onTap: () => context.push('/authors/${Uri.encodeComponent(a)}'),
          ),
      ],
    ];
    // Each separator stays at the end of the name before it, so a long
    // title never leaves a stray dot at the start of a line.
    final line = Wrap(
      key: const ValueKey('card-byline'),
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        for (final (i, link) in links.indexed)
          i == links.length - 1
              ? link
              : Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(child: link),
                    dot,
                  ],
                ),
      ],
    );
    if (inline) {
      return Transform.translate(offset: const Offset(-6, 0), child: line);
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 8, 14, 0),
      child: line,
    );
  }
}

class _Link extends StatelessWidget {
  const _Link({super.key, required this.text, this.style, this.onTap});
  final String text;
  final TextStyle? style;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(6),
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
      child: Text(text, style: style),
    ),
  );
}

/// Favourite, reactions (one button opening the five), comments, save to
/// a collection and share, then gift. Counts show only once there are any.
class PostActionBar extends ConsumerWidget {
  const PostActionBar({super.key, required this.post, this.listen = false});
  final Post post;

  /// Shows a Listen button for the post's card.
  final bool listen;

  Future<void> _guard(
    BuildContext context,
    Future<void> Function() action,
  ) async {
    try {
      await action();
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(errorMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final store = ref.read(postStoreProvider.notifier);
    final stats = post.stats;
    final writer = post.card.author;
    final me = ref.watch(sessionProvider.select((s) => s.user?.id));
    // Writers can't gift their own cards; others can report a member's card.
    final mine = writer != null && me != null && writer.id == me;
    final reportable = writer != null && !mine && !post.isSummary;
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 2, 14, 6),
      child: LayoutBuilder(
        builder: (context, c) {
          // Large text needs more room for the Gift label too.
          final grow = MediaQuery.textScalerOf(context).scale(100) / 100;
          final narrow =
              c.maxWidth < (listen ? 400 : 360) + (grow - 1).clamp(0, 2) * 160;
          // The tablet grid's narrowest columns leave Save to the card page.
          final tight = c.maxWidth < 320;
          void gift() {
            if (!ensureSignedIn(context, ref)) return;
            showGiftSheet(context, post);
          }

          // The buttons on the left scale down a little rather than push
          // past the edge when the counts are long or the text is large.
          return Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _CountButton(
                        key: const ValueKey('post-favorite'),
                        label: 'Favourite',
                        toggled: post.favorited,
                        tooltip: post.favorited
                            ? 'Remove from favourites'
                            : 'Add to favourites',
                        icon: post.favorited
                            ? Icons.favorite_rounded
                            : Icons.favorite_border_rounded,
                        color: post.favorited
                            ? Candlelight.of(context).react
                            : null,
                        count: stats.favorites,
                        onPressed: () {
                          if (!ensureSignedIn(context, ref)) return;
                          _guard(context, () => store.toggleFavorite(post));
                        },
                      ),
                      _ReactButton(
                        post: post,
                        onReact: (r) {
                          if (!ensureSignedIn(context, ref)) return;
                          _guard(context, () => store.react(post, r));
                        },
                      ),
                      _CountButton(
                        key: const ValueKey('post-comments'),
                        label: 'Comments',
                        tooltip: 'Comments',
                        icon: Icons.chat_bubble_outline_rounded,
                        count: stats.comments,
                        onPressed: () => context.push(
                          '/posts/${Uri.encodeComponent(post.id)}/comments',
                          extra: post,
                        ),
                      ),
                      if (!post.isSummary && !tight)
                        IconButton(
                          key: const ValueKey('post-save'),
                          tooltip: 'Save to a collection',
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                          onPressed: () =>
                              showStashPicker(context, ref, post.card),
                          icon: const Icon(
                            Icons.bookmark_border_rounded,
                            size: 22,
                          ),
                        ),
                      Builder(
                        builder: (context) => _CountButton(
                          key: const ValueKey('post-share'),
                          label: 'Share',
                          tooltip: 'Share',
                          icon: Icons.ios_share_rounded,
                          count: stats.shares,
                          onPressed: () => sharePost(context, ref, post),
                        ),
                      ),
                      if (listen)
                        _ListenPostButton(card: post.card, compact: true),
                    ],
                  ),
                ),
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // In a narrow column (the tablet grid) Gift is just its icon.
                  if (mine)
                    const SizedBox.shrink()
                  else if (narrow)
                    _CountButton(
                      key: const ValueKey('post-gift'),
                      label: 'Gift',
                      tooltip: 'Gift',
                      icon: Icons.volunteer_activism_outlined,
                      count: stats.gifts,
                      onPressed: gift,
                    )
                  else
                    TextButton.icon(
                      key: const ValueKey('post-gift'),
                      onPressed: gift,
                      icon: const Icon(
                        Icons.volunteer_activism_outlined,
                        size: 20,
                      ),
                      label: Text(
                        stats.gifts > 0
                            ? 'Gift · ${compactCount(stats.gifts)}'
                            : 'Gift',
                      ),
                    ),
                  if (reportable) _PostMenu(post: post),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}

/// One button for the five reactions: your reaction (or a smile) and the
/// total; tapping opens the five to pick from.
class _ReactButton extends StatefulWidget {
  const _ReactButton({required this.post, required this.onReact});
  final Post post;
  final ValueChanged<Reaction> onReact;

  @override
  State<_ReactButton> createState() => _ReactButtonState();
}

class _ReactButtonState extends State<_ReactButton> {
  final _menu = MenuController();

  @override
  Widget build(BuildContext context) {
    final post = widget.post;
    final total = post.stats.reactions.values.fold<int>(0, (a, b) => a + b);
    final mine = post.myReaction;
    final scheme = Theme.of(context).colorScheme;
    final react = Candlelight.of(context).react;
    return MenuAnchor(
      controller: _menu,
      alignmentOffset: const Offset(-8, 4),
      style: MenuStyle(
        shape: const WidgetStatePropertyAll(StadiumBorder()),
        padding: const WidgetStatePropertyAll(EdgeInsets.all(6)),
        backgroundColor: WidgetStatePropertyAll(Theme.of(context).cardColor),
      ),
      menuChildren: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final r in Reaction.values)
              _ReactionChip(
                reaction: r,
                count: post.stats.reactions[r.name] ?? 0,
                selected: mine == r,
                onTap: () {
                  _menu.close();
                  widget.onReact(r);
                },
              ),
          ],
        ),
      ],
      builder: (context, menu, _) => Semantics(
        button: true,
        label: mine == null
            ? 'React, $total'
            : 'Your reaction: ${mine.label}, $total',
        excludeSemantics: true,
        onTap: () => menu.isOpen ? menu.close() : menu.open(),
        child: Tooltip(
          message: 'React',
          child: TextButton(
            key: const ValueKey('post-react'),
            onPressed: () => menu.isOpen ? menu.close() : menu.open(),
            style: TextButton.styleFrom(
              foregroundColor: mine != null ? react : scheme.onSurfaceVariant,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              minimumSize: const Size(44, 44),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (mine != null)
                  Text(mine.emoji, style: const TextStyle(fontSize: 18))
                else
                  const Icon(Icons.add_reaction_outlined, size: 21),
                if (total > 0) ...[
                  const SizedBox(width: 6),
                  Text(compactCount(total)),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// More actions on a member's card: Report.
class _PostMenu extends ConsumerWidget {
  const _PostMenu({required this.post});
  final Post post;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PopupMenuButton<String>(
    key: const ValueKey('post-menu'),
    tooltip: 'More',
    icon: Icon(
      Icons.more_vert,
      size: 20,
      color: Theme.of(context).colorScheme.onSurfaceVariant,
    ),
    onSelected: (_) {
      if (!ensureSignedIn(context, ref)) return;
      reportPost(context, ref, post);
    },
    itemBuilder: (_) => const [
      PopupMenuItem(
        value: 'report',
        child: Row(
          children: [
            Icon(Icons.flag_outlined, size: 20),
            SizedBox(width: 12),
            Text('Report'),
          ],
        ),
      ),
    ],
  );
}

/// Asks for an optional reason, then reports a member's card.
Future<void> reportPost(BuildContext context, WidgetRef ref, Post post) async {
  final controller = TextEditingController();
  final reason = await showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Report this card?'),
      content: TextField(
        controller: controller,
        maxLength: 300,
        maxLines: 3,
        minLines: 1,
        decoration: const InputDecoration(labelText: 'Reason (optional)'),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('Cancel'),
        ),
        FilledButton(
          key: const ValueKey('report-send'),
          onPressed: () => Navigator.pop(ctx, controller.text.trim()),
          child: const Text('Report'),
        ),
      ],
    ),
  );
  if (reason == null || !context.mounted) return;
  final messenger = ScaffoldMessenger.of(context);
  try {
    await ref.read(repositoryProvider).reportPost(post.id, reason: reason);
    messenger.showSnackBar(
      const SnackBar(content: Text("Thanks, we'll take a look")),
    );
  } catch (e) {
    messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
  }
}

class _ReactionChip extends StatelessWidget {
  const _ReactionChip({
    required this.reaction,
    required this.count,
    required this.selected,
    required this.onTap,
  });
  final Reaction reaction;
  final int count;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final react = Candlelight.of(context).react;
    return Semantics(
      button: true,
      selected: selected,
      label: '${reaction.label}, $count',
      excludeSemantics: true,
      child: Tooltip(
        message: reaction.label,
        child: Material(
          key: ValueKey('reaction-${reaction.name}'),
          color: selected ? react.withValues(alpha: 0.14) : Colors.transparent,
          shape: StadiumBorder(
            side: BorderSide(color: selected ? react : Colors.transparent),
          ),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(reaction.emoji, style: const TextStyle(fontSize: 20)),
                  if (count > 0) ...[
                    const SizedBox(width: 4),
                    Text(
                      compactCount(count),
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: selected ? react : scheme.onSurfaceVariant,
                        fontWeight: selected ? FontWeight.w700 : null,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Listen to one post's card: its recording, or the device voice. While
/// it's the card playing, pauses and resumes it. An outlined "Listen" pill,
/// or just the icon when [compact].
class _ListenPostButton extends ConsumerWidget {
  const _ListenPostButton({
    required this.card,
    this.compact = false,
    this.iconOnly = false,
  });
  final IdeaCard card;
  final bool compact;

  /// An outlined square with just the icon, beside "Read the idea" in a
  /// narrow row.
  final bool iconOnly;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (current, playing) = ref.watch(
      listenProvider.select((s) {
        final on = s.active && !s.finished && s.current?.card.id == card.id;
        return (on, on && s.playing);
      }),
    );
    final listen = ref.read(listenProvider.notifier);
    void onPressed() {
      if (current) {
        listen.toggle();
      } else {
        listen.playCard(card);
      }
    }

    final icon = Icon(
      playing ? Icons.pause_rounded : Icons.headphones_rounded,
      size: compact ? 22 : 19,
    );
    final tooltip = playing ? 'Pause this idea' : 'Listen to this idea';
    if (iconOnly) {
      return Tooltip(
        message: tooltip,
        child: OutlinedButton(
          key: const ValueKey('post-listen'),
          onPressed: onPressed,
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(56, 46),
            padding: EdgeInsets.zero,
          ),
          child: Semantics(label: playing ? 'Pause' : 'Listen', child: icon),
        ),
      );
    }
    if (compact) {
      return IconButton(
        key: const ValueKey('post-listen'),
        tooltip: tooltip,
        color: Theme.of(context).colorScheme.onSurfaceVariant,
        onPressed: onPressed,
        icon: icon,
      );
    }
    return Tooltip(
      message: tooltip,
      child: OutlinedButton.icon(
        key: const ValueKey('post-listen'),
        onPressed: onPressed,
        style: OutlinedButton.styleFrom(minimumSize: const Size(0, 46)),
        icon: icon,
        label: Text(playing ? 'Pause' : 'Listen'),
      ),
    );
  }
}

class _CountButton extends StatelessWidget {
  const _CountButton({
    super.key,
    required this.label,
    required this.tooltip,
    required this.icon,
    required this.count,
    required this.onPressed,
    this.color,
    this.toggled,
  });

  /// What a screen reader announces before the count ("Favourite, 3"):
  /// otherwise it would hear only the number.
  final String label;
  final String tooltip;
  final IconData icon;
  final int count;
  final VoidCallback onPressed;
  final Color? color;

  /// For a toggle (favourite): whether it is on.
  final bool? toggled;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    toggled: toggled,
    label: '$label, $count',
    onTap: onPressed,
    excludeSemantics: true,
    child: Tooltip(
      message: tooltip,
      child: TextButton.icon(
        onPressed: onPressed,
        style: TextButton.styleFrom(
          foregroundColor:
              color ?? Theme.of(context).colorScheme.onSurfaceVariant,
          padding: EdgeInsets.symmetric(horizontal: count > 0 ? 9 : 8),
          minimumSize: const Size(44, 44),
        ),
        icon: Icon(icon, size: 22),
        label: count > 0 ? Text(compactCount(count)) : const SizedBox.shrink(),
      ),
    ),
  );
}
