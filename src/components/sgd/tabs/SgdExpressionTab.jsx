import React, { useMemo, useState } from 'react';
import SgdTable from '../SgdTable';
import SgdNetwork from '../SgdNetwork';
import { InfoDropdown, Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { locusTitle, pluralize, referenceText } from '../sgdUtils';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';
import './SgdExpressionTab.css';

// Histogram geometry (SGD client/jsx/components/viz/expression_chart.jsx).
const HEIGHT = 300;
const WIDTH = 900;
const SIDE_PADDING = 100;
const TOP_PADDING = 20;
const LOG_TICKS = [10, 100, 1000, 10000, 100000, 1000000];

const CHART_HELP = 'The histogram panel contains a Y-axis toggle. The default view is in log10 space to better visualize the large amount of data, and enhance the tails at either expression extreme. Move the toggle to view the data in linear space. Clickable histogram bars filter the dataset results presented in the table below based on increased or decreased log2 expression ratios.';

/**
 * The "log2ratio=min:max" strings SGD attaches to each dataset row
 * (evidence.js dataset_datat_to_table); the histogram filters on them.
 */
function histStrings(dataset) {
  return (dataset.hist_values || []).map((minRange) => {
    const maxRange = minRange + 0.5;
    const lo = minRange === -5.5 ? '*' : minRange.toFixed(1);
    const hi = maxRange === 5.5 ? '*' : maxRange.toFixed(1);
    return `log2ratio=${lo}:${hi}`;
  });
}

function niceLinearTicks(max) {
  const raw = max / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const ticks = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  return ticks;
}

function ExpressionHistogram({ overview, minValue, maxValue, onBarClick, activeFilter }) {
  const [logAxis, setLogAxis] = useState(true);

  const keys = useMemo(
    () => Object.keys(overview).map(parseFloat).sort((a, b) => a - b), [overview]
  );
  const bars = keys.map((k, i) => ({ origKey: k, key: i === 0 ? minValue : k, value: overview[String(k)] ?? overview[k.toFixed(1)] ?? 0 }));
  // x positions: bucket edges [minValue, k1, k2, ..., maxValue] spaced evenly.
  const edges = [minValue, ...keys.slice(1), maxValue];
  const plotW = WIDTH - 2 * SIDE_PADDING;
  const plotH = HEIGHT - 2 * TOP_PADDING;
  const xOf = (i) => (plotW * i) / (edges.length - 1);
  const band = plotW / (edges.length - 1);
  const barW = band * 0.95;
  const maxY = Math.max(1, ...bars.map((b) => b.value));
  const yOf = (v) => {
    if (logAxis) return v <= 1 ? 0 : (Math.log10(v) / Math.log10(maxY)) * plotH;
    return (v / maxY) * plotH;
  };
  const yTicks = logAxis ? LOG_TICKS.filter((t) => t <= maxY) : niceLinearTicks(maxY);

  const barColor = (b, i) => {
    if (i === 0) return '#13E063';
    if (i === bars.length - 1) return '#D90000';
    return b.key >= 0 ? '#860004' : '#0E8B3F';
  };

  const clickBar = (i) => {
    const lo = i === 0 ? '*' : keys[i].toFixed(1);
    const hi = i === keys.length - 1 ? '*' : keys[i + 1].toFixed(1);
    onBarClick(`log2ratio=${lo}:${hi}`, lo, hi);
  };

  return (
    <div className="expression-histogram">
      <div className="sgd-histogram-tools">
        {/* SGD: "log10 Y-Axis" / "Linear Y-Axis" radio buttons */}
        <span className="sgd-scale-toggle">
          <label>
            <input type="radio" name="sgd-expression-axis" checked={logAxis} onChange={() => setLogAxis(true)} /> log10 Y-Axis
          </label>
          <label>
            <input type="radio" name="sgd-expression-axis" checked={!logAxis} onChange={() => setLogAxis(false)} /> Linear Y-Axis
          </label>
        </span>
        <InfoDropdown>{CHART_HELP}</InfoDropdown>
      </div>
      <span className="histogram-axis-text y"><i>Number of Conditions</i></span>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ width: '100%', height: 'auto' }} role="img"
        aria-label="Histogram of log2 expression ratios across conditions">
        <g transform={`translate(${SIDE_PADDING}, ${TOP_PADDING})`}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={0} x2={plotW} y1={plotH - yOf(t)} y2={plotH - yOf(t)} stroke="#e4e4e4" />
              <text x={-8} y={plotH - yOf(t) + 4} textAnchor="end" fontSize={12} fill="#444">{t.toLocaleString()}</text>
            </g>
          ))}
          {bars.map((b, i) => (
            <rect
              key={b.origKey}
              x={xOf(i) + 0.025 * band}
              y={plotH - yOf(b.value)}
              width={barW}
              height={yOf(b.value)}
              fill={barColor(b, i)}
              opacity={activeFilter && activeFilter.index !== i ? 0.35 : 1}
              style={{ cursor: 'pointer' }}
              onClick={() => clickBar(i)}
            >
              <title>{`${b.value.toLocaleString()} conditions`}</title>
            </rect>
          ))}
          <line x1={0} x2={plotW} y1={plotH} y2={plotH} stroke="#333" />
          {edges.map((e, i) => (
            <text key={i} x={xOf(i)} y={plotH + 15} textAnchor="middle" fontSize={11} fill="#444">{e.toFixed(1)}</text>
          ))}
        </g>
      </svg>
      <span className="histogram-axis-text x"><i>log2 Ratio</i></span>
    </div>
  );
}

// Dataset names/descriptions carry inline HTML (e.g. <i>abf1-1</i>) that SGD renders.
const stripTags = (html) => (html || '').replace(/<[^>]*>/g, '');

// Visible columns of SGD's dataset_table (expression_details.js create_expression_table).
const DATASET_COLUMNS = [
  {
    header: 'Dataset',
    render: (d) => <SgdLink link={d.link}><SgdHtml html={d.display_name} /></SgdLink>,
    text: (d) => stripTags(d.display_name),
  },
  {
    header: 'Description',
    render: (d) => <SgdHtml html={d.short_description || ''} />,
    text: (d) => stripTags(d.short_description),
  },
  {
    header: 'Keywords',
    render: (d) => (d.tags || []).map((t, i) => (
      <React.Fragment key={t.link || t.display_name}>
        {i > 0 && ', '}
        <SgdLink link={t.link}>{t.display_name}</SgdLink>
      </React.Fragment>
    )),
    text: (d) => (d.tags || []).map((t) => t.display_name).join(', '),
  },
  {
    header: 'Number of Conditions',
    text: (d) => String(d.condition_count ?? ''),
    sortValue: (d) => d.condition_count,
  },
  {
    header: 'Reference',
    render: (d) => <SgdReference reference={d.reference} />,
    text: (d) => referenceText(d.reference),
  },
];

// SGD create_coexpression_table.
const COEXPRESSION_COLUMNS = [
  { header: 'Rank', text: (p) => String(p.rank), sortValue: (p) => p.rank },
  { header: 'Gene', render: (p) => <SgdLink link={p.link}>{p.display_name}</SgdLink>, text: (p) => p.display_name },
  { header: 'Systematic Name', text: (p) => p.systematic_name || '' },
  { header: 'Co-expression Score', text: (p) => p.score.toFixed(2), sortValue: (p) => p.score },
  { header: 'Datasets', text: (p) => String(p.dataset_count), sortValue: (p) => p.dataset_count },
  { header: 'Description', text: (p) => p.description || '' },
];

// SGD coexpression_graph: edge width 1-6 scaled by score; purple edges.
function coexpressionGraph(network) {
  const scores = network.edges.map((e) => e.score);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  return {
    nodes: network.nodes.map((n) => ({
      data: {
        id: n.sgdid, name: n.display_name, link: n.link, type: 'BIOENTITY', sub_type: n.focus ? 'FOCUS' : null,
      },
    })),
    edges: network.edges.map((e) => ({
      data: {
        source: e.source,
        target: e.target,
        score: max > min ? 1 + (5 * (e.score - min)) / (max - min) : 3,
        class_type: 'EXPRESSION',
        direction: 'positive',
      },
    })),
  };
}

const COEXPRESSION_STYLE = [
  { selector: 'edge', style: { width: 'data(score)', opacity: 0.8, 'line-color': '#AF8DC3' } },
];

/** Expression histogram as shown on the locus Summary; bars open the Expression tab. */
export function SummaryExpressionChart({ locus, onOpen }) {
  const expression = useSgdData(locus.sgdid, 'expression');
  const datasets = Array.isArray(expression.data?.datasets) ? expression.data.datasets : [];
  if (expression.loading) return <Loading what="expression data" />;
  if (datasets.length === 0) return null;
  return (
    <div className="panel">
      <ExpressionHistogram
        overview={expression.data.overview || {}}
        minValue={expression.data.min_value}
        maxValue={expression.data.max_value}
        onBarClick={onOpen}
        activeFilter={null}
      />
    </div>
  );
}

function SgdExpressionTab({ locus }) {
  const expression = useSgdData(locus.sgdid, 'expression');
  const coexpression = useSgdData(locus.sgdid, 'coexpression');
  const [histFilter, setHistFilter] = useState(null);

  const datasets = useMemo(
    () => (Array.isArray(expression.data?.datasets) ? expression.data.datasets : []), [expression.data]
  );
  const hasDatasets = datasets.length > 0;
  const filteredDatasets = useMemo(() => {
    if (!histFilter) return datasets;
    return datasets.filter((d) => histStrings(d).includes(histFilter.value));
  }, [datasets, histFilter]);
  const referenceCount = useMemo(
    () => new Set(datasets.filter((d) => d.reference).map((d) => d.reference.id)).size, [datasets]
  );

  const coexp = coexpression.data;
  const partners = Array.isArray(coexp?.partners) ? coexp.partners : [];
  const hasCoexpression = partners.length > 0;
  const graph = useMemo(
    () => (coexp?.network?.nodes?.length > 1 ? coexpressionGraph(coexp.network) : null), [coexp]
  );
  const expressionUrls = (locus.urls || []).filter((u) => u.category === 'LOCUS_EXPRESSION');
  const spell = expressionUrls.find((u) => u.display_name === 'SPELL');

  const sections = [
    { id: 'overview', label: 'Expression Overview' },
    { id: 'annotations', label: 'Annotations' },
    hasCoexpression && { id: 'network', label: 'Similar Expression Profiles' },
    expressionUrls.length > 0 && { id: 'resources', label: 'Resources' },
  ];

  const onBarClick = (value, lo, hi) => {
    const keys = Object.keys(expression.data.overview).map(parseFloat).sort((a, b) => a - b);
    const index = lo === '*' ? 0 : keys.findIndex((k) => k.toFixed(1) === lo);
    setHistFilter((prev) => (prev?.value === value ? null : { value, lo, hi, index }));
    const el = document.getElementById('annotations');
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  };

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Expression`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/expression-data', label: 'Expression Help' }}
        info="Referenced datasets may contain one or more condition(s), and as a result there may be a greater number of conditions than datasets represented in a single clickable histogram bar. The histogram division at 0.0 separates the down-regulated (green) conditions and datasets from those that are up-regulated (red). Datasets are assigned one or more categories to facilitate grouping, filtering and browsing. Expression data are derived from records contained in the Gene Expression Omnibus, and are first log2 transformed and normalized. The PCL files generated for each dataset are used to populate the expression analysis tool SPELL."
      >
        {expression.loading && <Loading what="expression data" />}
        <LoadError error={expression.error} />
        {!expression.loading && !expression.error && (hasDatasets ? (
          <div className="panel">
            <ExpressionHistogram
              overview={expression.data.overview || {}}
              minValue={expression.data.min_value}
              maxValue={expression.data.max_value}
              onBarClick={onBarClick}
              activeFilter={histFilter}
            />
          </div>
        ) : (
          <p>No expression data for {locus.display_name}.</p>
        ))}
        {spell && (
          <p>
            View genes with similar expression profiles using{' '}
            <strong><SgdLink link={spell.link}>{spell.display_name}</SgdLink></strong>{' '}
            (Serial Pattern of Expression Levels Locator).
          </p>
        )}
      </SgdSection>

      <SgdSection
        id="annotations"
        title="Annotations"
        label={hasDatasets
          ? `${pluralize(datasets.length, 'dataset', 'datasets')} for ${pluralize(referenceCount, 'reference', 'references')}`
          : null}
        info="Datasets are used to populate the expression analysis tool SPELL and may contain data for more than one unique experimental condition. All data is log2 transformed and normalized, and the files are provided in PCL format. Short descriptions of the experimental focus are provided, as are categories, assigned based on the area(s) of biology investigated and used in SPELL to group and filter like data. The number of unique experimental conditions are indicated and all datasets are referenced."
      >
        {histFilter && (
          <p className="sgd-hist-filter">
            Showing datasets with conditions at log2 ratio {histFilter.lo} to {histFilter.hi}{' '}
            ({pluralize(filteredDatasets.length, 'dataset', 'datasets')}).{' '}
            <button type="button" className="small button secondary" onClick={() => setHistFilter(null)}>Clear filter</button>
          </p>
        )}
        {!expression.loading && (
          <SgdTable
            columns={DATASET_COLUMNS}
            rows={filteredDatasets}
            defaultSort={{ index: 0, dir: 'asc' }}
            emptyMessage={`No expression data for ${locus.display_name}`}
            downloadName={`${locus.display_name}_expression`}
          />
        )}
      </SgdSection>

      {hasCoexpression && (
        <SgdSection
          id="network"
          title="Similar Gene Expression Profiles"
          info={`Genes with expression profiles most similar to ${locus.display_name}'s across the SGD expression datasets (the data behind SPELL). For each dataset, the Pearson correlation of every pair of genes is Fisher z-transformed and standardized within the dataset; a pair's co-expression score is the mean of these values over all datasets that measure both genes (after SPELL, Hibbs et al. 2007, without query-specific dataset weighting). The diagram shows ${locus.display_name} (yellow) and its 20 most co-expressed genes, with lines between genes that are at least as strongly co-expressed; the table lists the top 100.`}
        >
          <p>
            Top {partners.length} genes co-expressed with {locus.display_name} across{' '}
            {coexp.locus?.dataset_count} expression datasets (of {coexp.method?.datasets} analyzed;
            computed {coexp.method?.computed}).
          </p>
          {graph && (
            <SgdNetwork
              graph={graph}
              style={COEXPRESSION_STYLE}
              legend={[
                { color: '#fade71', label: 'Current Locus' },
                { color: '#757575', label: 'Other Locus' },
              ]}
            />
          )}
          <h3>Top co-expressed genes <span className="round secondary label">{pluralize(partners.length, 'gene', 'genes')}</span></h3>
          <SgdTable
            columns={COEXPRESSION_COLUMNS}
            rows={partners}
            defaultSort={{ index: 0, dir: 'asc' }}
            emptyMessage={`No co-expressed genes for ${locus.display_name}`}
            downloadName={`${locus.display_name}_coexpressed_genes`}
          />
        </SgdSection>
      )}
      {coexpression.loading && <Loading what="co-expression data" />}

      {expressionUrls.length > 0 && (
        <SgdSection id="resources" title="Resources">
          <div className="panel">
            <p>
              {expressionUrls.map((u, i) => (
                <React.Fragment key={`${u.link}-${i}`}>
                  {i > 0 && ' | '}
                  <SgdLink link={u.link}>{u.display_name}</SgdLink>
                </React.Fragment>
              ))}
            </p>
          </div>
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdExpressionTab;
