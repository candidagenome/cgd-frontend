// Plain helpers shared by CGD's S. cerevisiae (SGD) pages. Kept out of the
// component modules so React Fast Refresh works for those.

export const SGD_SITE = 'https://www.yeastgenome.org';

export const SC_LOCUS_BASE = '/sc/locus';

/**
 * Map a link from SGD JSON to where CGD should send the user.
 * - SGD gene pages (/locus/...) stay inside CGD's S. cerevisiae pages.
 * - Every other SGD-relative link (GO terms, references, phenotypes, alleles,
 *   strains, ...) opens on yeastgenome.org.
 * Returns { href, internal }.
 */
export function resolveSgdLink(link) {
  if (!link) return null;
  if (/^https?:\/\//i.test(link) || link.startsWith('//') || link.startsWith('mailto:')) {
    return { href: link, internal: false };
  }
  const locus = link.match(/^\/locus\/([^/?#]+)(\/[^?#]*)?/);
  if (locus) {
    const sub = locus[2] && locus[2] !== '/overview' ? locus[2] : '';
    return { href: `${SC_LOCUS_BASE}/${locus[1]}${sub}`, internal: true };
  }
  if (link.startsWith('/')) {
    return { href: `${SGD_SITE}${link}`, internal: false };
  }
  return { href: link, internal: false };
}

/** Rewrite href attributes in an SGD HTML fragment (paragraphs, summaries). */
export function rewriteSgdHtml(html) {
  if (!html) return '';
  return html.replace(/href=(["'])([^"']*)\1/g, (match, quote, link) => {
    const resolved = resolveSgdLink(link);
    if (!resolved) return match;
    const target = resolved.internal ? '' : ' target="_blank" rel="noopener noreferrer"';
    return `href=${quote}${resolved.href}${quote}${target}`;
  });
}

/** Plain-text form of a reference, for table search and downloads. */
export function referenceText(reference) {
  if (!reference) return '';
  const pmid = reference.pubmed_id != null ? String(reference.pubmed_id) : '';
  return pmid && pmid !== 'None' ? `${reference.display_name} PMID:${pmid.replace(/^PMID:/, '')}`
    : reference.display_name || '';
}

/** Page title as SGD writes it: "ACT1 / YFL039C" (or just the name). */
export function locusTitle(locus) {
  if (!locus) return '';
  return locus.display_name === locus.format_name
    ? locus.display_name
    : `${locus.display_name} / ${locus.format_name}`;
}

export function pluralize(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Save rows as a tab-delimited .txt file (SGD's "Download (.txt)" button). */
export function downloadTsv(filename, headers, rows) {
  const clean = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const lines = [headers.map(clean).join('\t'), ...rows.map((r) => r.map(clean).join('\t'))];
  const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Base cytoscape style shared by SGD's network diagrams (SGDFrontend
// static/js/*_details.js graph_style): white-on-grey gene labels, a yellow
// focus gene, light curved edges.
export const SGD_BASE_STYLE = [
  {
    selector: 'node',
    style: {
      content: 'data(name)',
      'font-family': 'helvetica',
      'font-size': 14,
      'text-outline-width': 3,
      'text-outline-color': '#888',
      'text-valign': 'center',
      color: '#fff',
      width: 30,
      height: 30,
      'border-color': '#fff',
      'background-color': '#757575',
      // Long term/domain ids (e.g. G3DSA:3.30.420.40) shrink and wrap.
      'text-wrap': 'ellipsis',
      'text-max-width': '140px',
    },
  },
  {
    selector: 'node[name]',
    style: {
      'font-size': (ele) => (String(ele.data('name')).length > 14 ? 11 : 14),
    },
  },
  {
    selector: 'edge',
    style: {
      width: 1.5,
      'curve-style': 'bezier',
      'line-color': '#c8c8c8',
      opacity: 0.5,
    },
  },
  {
    selector: "node[category='FOCUS'], node[sub_type='FOCUS']",
    style: {
      'background-color': '#fade71',
      'text-outline-color': '#fff',
      'text-outline-width': 4,
      color: '#888',
    },
  },
];

/** Wrap bare {name, id, ...} node/edge objects as cytoscape {data: ...}. */
export function asCyElements(items) {
  return (items || []).map((item) => (item && item.data ? item : { data: item }));
}
