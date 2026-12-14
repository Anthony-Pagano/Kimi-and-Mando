// Hands the config's bubble and panel colours and sizes to the style sheet
// (ui.css, and map.css for the map) as CSS variables, so every value still lives in visuals.ts.

import type { Visuals } from "../config/visuals";

/** The CSS variables for the bubbles, the history panel, the map and the display along the top, by name. */
export function themeVariables(visuals: Visuals): Record<string, string> {
  const { bubbles, history, stats, touch, whoCard, lookBack: { bar } } = visuals;
  const px = (value: number): string => `${value}px`;
  const { map, moments, cloud: { place: { corners } } } = visuals;
  const variables: Record<string, string> = {
    "--bubble-font-size": px(bubbles.fontSize),
    "--bubble-max-width": px(bubbles.maxWidth),
    "--bubble-padding": px(bubbles.padding),
    "--bubble-round": px(bubbles.round),
    "--bubble-edge-width": px(bubbles.edgeWidth),
    "--bubble-gap": px(bubbles.gap),
    "--bubble-puff-size": px(bubbles.puffSize),
    "--bubble-unheard-edge": `${bubbles.unheard.edge * 100}%`,
    "--bubble-unheard-text": `${bubbles.unheard.text * 100}%`,
    "--history-width": px(history.width),
    "--history-font-size": px(history.fontSize),
    "--history-round": px(history.round),
    "--history-slide": `${history.slideSeconds}s`,
    "--history-background": history.background,
    "--history-text": history.text,
    "--history-muted": history.muted,
    "--who-width": px(whoCard.width),
    "--who-width-below": px(whoCard.widthBelow),
    "--who-edge": px(whoCard.edge),
    "--who-over-closer": px(whoCard.overCloser),
    "--who-tallest-beside": px(whoCard.tallest.beside),
    "--who-tallest-below": px(whoCard.tallest.below),
    "--who-face": px(whoCard.face),
    "--item-width": px(visuals.items.card.width),
    "--look-back-height": px(bar.height),
    "--look-back-most": px(bar.most),
    "--look-back-left": px(bar.corners.left),
    "--look-back-left-narrow": px(bar.corners.leftNarrow),
    "--look-back-right": px(bar.corners.right),
    "--look-back-button": px(bar.button),
    "--look-back-thumb": px(bar.thumb),
    "--look-back-line": px(bar.line),
    "--look-back-mark-width": px(bar.mark.width),
    "--look-back-mark-height": px(bar.mark.height),
    "--look-back-row": px(bar.row.wide),
    "--look-back-row-tall": px(bar.row.tall),
    "--touch": px(touch),
    "--stats-inset": px(stats.inset),
    "--stats-font-size": px(stats.fontSize),
    "--stats-offline": String(stats.offline),
    "--stats-picture": px(stats.picture.wide),
    "--stats-picture-narrow": px(stats.picture.narrow),
    "--stats-bar": px(stats.bar.wide),
    "--stats-bar-narrow": px(stats.bar.narrow),
    "--stats-bar-height": px(stats.bar.height),
    "--stats-rent-bar": px(stats.rent.bar.wide),
    "--stats-rent-bar-narrow": px(stats.rent.bar.narrow),
    "--stats-trend-font-size": px(stats.trend.fontSize),
    "--stats-trend-ink": `${stats.trend.ink * 100}%`,
    "--stats-trend-fill": String(stats.trend.fill),
    "--stats-change": `${stats.changeSeconds}s`,
    "--stats-rock": `${stats.rockSeconds}s`,
    "--stats-good": stats.colors.good,
    "--stats-warning": stats.colors.warning,
    "--stats-bad": stats.colors.bad,
    "--map-width": px(map.width),
    "--map-height": px(map.height),
    "--map-edge": px(map.edge),
    "--map-dark": String(map.dark),
    "--map-row": px(map.tree.row),
    "--map-dot": px(map.dot.most),
    "--map-badge": px(map.badge),
    "--map-chart-font-size": px(map.chart.fontSize),
    "--map-hobby": map.colors.hobby,
    "--map-interest": map.colors.interest,
    "--map-faded": map.colors.faded,
    "--map-dropped": map.colors.dropped,
    "--map-meh": map.colors.meh,
    "--moment-seconds": `${moments.seconds}s`,
    "--moment-comes": `${moments.comes}s`,
    "--moment-goes": `${moments.goes}s`,
    "--moment-dark-seconds": `${moments.dark.seconds}s`,
    "--moment-dark-goes": `${moments.dark.goes}s`,
    "--moment-title": px(moments.titleSize.wide),
    "--moment-title-narrow": px(moments.titleSize.narrow),
    "--moment-text-size": px(moments.textSize),
    "--moment-under-counts": px(Math.max(corners.wide.counts.foot, corners.small.counts.foot)),
    "--moment-beside-counts": px(corners.small.counts.width),
    "--moment-panel": moments.panel,
    "--moment-text": moments.text,
    "--moment-evicted": moments.evicted,
    "--moment-paid": moments.paid,
  };
  for (const who of ["mando", "kimi"] as const) {
    const colors = bubbles[who];
    variables[`--${who}-speech-fill`] = colors.speechFill;
    variables[`--${who}-speech-edge`] = colors.speechEdge;
    variables[`--${who}-thought-fill`] = colors.thoughtFill;
    variables[`--${who}-thought-edge`] = colors.thoughtEdge;
    variables[`--${who}-text`] = colors.text;
  }
  return variables;
}

/** Sets the variables on an element (the page's root), where the style sheet reads them. */
export function applyTheme(element: HTMLElement, visuals: Visuals): void {
  for (const [name, value] of Object.entries(themeVariables(visuals))) element.style.setProperty(name, value);
}
