import 'package:flutter/material.dart';

/// A page: a title, an optional line under it, and scrolling content no wider than reads well.
class PageBody extends StatelessWidget {
  const PageBody({super.key, required this.title, this.subtitle, required this.children});

  final String title;
  final String? subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(32, 28, 32, 32),
      child: Align(
        alignment: Alignment.topLeft,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title, style: t.headlineSmall),
              if (subtitle != null) ...[
                const SizedBox(height: 4),
                Text(subtitle!, style: t.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
              ],
              const SizedBox(height: 20),
              ...children,
            ],
          ),
        ),
      ),
    );
  }
}

/// A card with a heading, used for each block on a page.
class Section extends StatelessWidget {
  const Section({super.key, required this.title, this.leading, this.trailing, required this.children});

  final String title;
  final Widget? leading;
  final Widget? trailing;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                if (leading != null) ...[leading!, const SizedBox(width: 10)],
                Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium)),
                ?trailing,
              ],
            ),
            const SizedBox(height: 12),
            ...children,
          ],
        ),
      ),
    );
  }
}

/// A coloured line of text with an icon: ok, warning or error.
class StatusLine extends StatelessWidget {
  const StatusLine(this.text, {super.key, this.kind = StatusKind.info});
  final String text;
  final StatusKind kind;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (icon, color) = switch (kind) {
      StatusKind.ok => (Icons.check_circle, Colors.green.shade600),
      StatusKind.warn => (Icons.warning_amber_rounded, Colors.orange.shade700),
      StatusKind.error => (Icons.error, cs.error),
      StatusKind.info => (Icons.info_outline, cs.onSurfaceVariant),
    };
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(width: 8),
          Expanded(child: Text(text)),
        ],
      ),
    );
  }
}

enum StatusKind { ok, warn, error, info }

/// Shows an action's error, if any.
void showResult(BuildContext context, String? error, {String? success}) {
  if (!context.mounted) return;
  final text = error ?? success;
  if (text == null) return;
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(text),
      backgroundColor: error != null ? Theme.of(context).colorScheme.error : null,
      duration: Duration(seconds: error != null ? 8 : 4),
      showCloseIcon: true,
    ),
  );
}
