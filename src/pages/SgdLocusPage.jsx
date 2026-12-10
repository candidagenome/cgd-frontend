import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSgdLocus } from '../components/sgd/useSgdData';
import { SC_LOCUS_BASE, SGD_SITE, locusTitle } from '../components/sgd/sgdUtils';
import { SGD_ORGANISM } from '../constants/organisms';
import locusApi from '../api/locusApi';
import { applySeo } from '../utils/seo';
import './SgdLocusPage.css';

const SummaryTab = lazy(() => import('../components/sgd/tabs/SgdSummaryTab'));
const SequenceTab = lazy(() => import('../components/sgd/tabs/SgdSequenceTab'));
const ProteinTab = lazy(() => import('../components/sgd/tabs/SgdProteinTab'));
const GoTab = lazy(() => import('../components/sgd/tabs/SgdGoTab'));
const PhenotypeTab = lazy(() => import('../components/sgd/tabs/SgdPhenotypeTab'));
const DiseaseTab = lazy(() => import('../components/sgd/tabs/SgdDiseaseTab'));
const InteractionTab = lazy(() => import('../components/sgd/tabs/SgdInteractionTab'));
const RegulationTab = lazy(() => import('../components/sgd/tabs/SgdRegulationTab'));
const ExpressionTab = lazy(() => import('../components/sgd/tabs/SgdExpressionTab'));
const LiteratureTab = lazy(() => import('../components/sgd/tabs/SgdLiteratureTab'));
const HomologyTab = lazy(() => import('../components/sgd/tabs/SgdHomologyTab'));

// SGD's locus tabs, in SGD's order (SGDFrontend templates/tabs.jinja2).
// path is the URL suffix used by both SGD and these pages; flag is the
// /locus/{id}/tabs key that says whether the gene has data for the tab.
const SGD_TABS = [
  { id: 'summary', label: 'Summary', path: '', flag: 'summary_tab', component: SummaryTab },
  { id: 'sequence', label: 'Sequence', path: 'sequence', flag: 'sequence_tab', component: SequenceTab },
  { id: 'protein', label: 'Protein', path: 'protein', flag: 'protein_tab', component: ProteinTab },
  { id: 'go', label: 'Gene Ontology', path: 'go', flag: 'go_tab', component: GoTab },
  { id: 'phenotype', label: 'Phenotype', path: 'phenotype', flag: 'phenotype_tab', component: PhenotypeTab },
  { id: 'disease', label: 'Disease', path: 'disease', flag: 'disease_tab', component: DiseaseTab },
  { id: 'interaction', label: 'Interactions', path: 'interaction', flag: 'interaction_tab', component: InteractionTab },
  { id: 'regulation', label: 'Regulation', path: 'regulation', flag: 'regulation_tab', component: RegulationTab },
  { id: 'expression', label: 'Expression', path: 'expression', flag: 'expression_tab', component: ExpressionTab },
  { id: 'literature', label: 'Literature', path: 'literature', flag: 'literature_tab', component: LiteratureTab },
  { id: 'homology', label: 'Homology', path: 'homology', flag: 'homology_tab', component: HomologyTab },
];

const CGD_ORGANISM_ORDER = [
  'Candida albicans SC5314',
  'Candida dubliniensis CD36',
  'Candida tropicalis MYA-3404',
  'Candida parapsilosis CDC317',
  'Candida auris B8441',
  'Candida glabrata CBS138',
];

/**
 * Organism selector for the S. cerevisiae page, matching the CGD locus page
 * selector: S. cerevisiae is selected; Candida organisms with an ortholog of
 * this gene navigate to that CGD locus.
 */
function ScOrganismSelector({ sgdid }) {
  const navigate = useNavigate();
  // Keyed by SGDID so a previous gene's orthologs are never shown.
  const [resolved, setResolved] = useState({ sgdid: null, orthologs: {} });

  useEffect(() => {
    let cancelled = false;
    // SGD gene -> its Candida ortholog(s), then that locus's orthologs in the
    // other Candida species.
    locusApi.resolveSyntenyTarget({ sgdid, source: 'SGD' })
      .then(async (res) => {
        const map = {};
        const direct = [res?.target, ...(res?.candidates || [])].filter(Boolean);
        direct.forEach((c) => {
          if (!map[c.organism]) map[c.organism] = c.feature_name;
        });
        if (direct.length > 0) {
          const more = await locusApi.getOrthologOrganisms(direct[0].feature_name).catch(() => null);
          (more?.organisms || []).forEach((o) => {
            if (!map[o.organism]) map[o.organism] = o.feature_name;
          });
        }
        if (!cancelled) setResolved({ sgdid, orthologs: map });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sgdid]);
  const orthologs = resolved.sgdid === sgdid ? resolved.orthologs : {};

  return (
    <div className="organism-selector sgd-organism-selector">
      <label htmlFor="organism-select-sgd">Select Organism: </label>
      <select
        id="organism-select-sgd"
        className="organism-dropdown"
        value={SGD_ORGANISM}
        onChange={(e) => { if (orthologs[e.target.value]) navigate(`/locus/${orthologs[e.target.value]}`); }}
      >
        {CGD_ORGANISM_ORDER.map((org) => (
          <option key={org} value={org} disabled={!orthologs[org]} style={orthologs[org] ? undefined : { color: '#999' }}>
            {org}
          </option>
        ))}
        <option value={SGD_ORGANISM}>{SGD_ORGANISM}</option>
      </select>
    </div>
  );
}

function SgdLocusPage() {
  const { id, tab: tabPath = '' } = useParams();
  const navigate = useNavigate();
  const { locus, tabs, loading, error, notFound } = useSgdLocus(id);

  const activeTab = SGD_TABS.find((t) => t.path === tabPath) || SGD_TABS[0];

  // Canonical URL uses the SGDID, like SGD (ACT1 -> /sc/locus/S000001855).
  useEffect(() => {
    if (locus?.sgdid && id !== locus.sgdid) {
      navigate(`${SC_LOCUS_BASE}/${locus.sgdid}${activeTab.path ? `/${activeTab.path}` : ''}`, { replace: true });
    }
  }, [locus, id, activeTab.path, navigate]);

  useEffect(() => {
    if (!locus) return;
    const title = `${locusTitle(locus)} ${activeTab.id === 'summary' ? '' : `${activeTab.label} `}| S. cerevisiae | Candida Genome Database`;
    applySeo({
      title: title.replace(/\s+/g, ' '),
      description: `${locus.display_name} (${locus.format_name}) in Saccharomyces cerevisiae S288C: ${activeTab.label} data from SGD.`,
      canonicalPath: `${SC_LOCUS_BASE}/${locus.sgdid}${activeTab.path ? `/${activeTab.path}` : ''}`,
      type: 'profile',
    });
  }, [locus, activeTab]);

  // New tab: scroll to the #section in the URL once it renders, else the top.
  const { hash } = useLocation();
  useEffect(() => {
    const target = hash ? decodeURIComponent(hash.slice(1)) : null;
    if (!target) {
      window.scrollTo(0, 0);
      return undefined;
    }
    let tries = 0;
    const timer = setInterval(() => {
      const el = document.getElementById(target);
      tries += 1;
      if (el) {
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70 });
        clearInterval(timer);
      } else if (tries > 50) {
        clearInterval(timer);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [activeTab.id, id, hash]);

  if (loading) {
    return (
      <div className="sgd-page">
        <div className="loading-page">
          <div className="loading-spinner" />
          <p>Loading <strong>{id}</strong> from SGD…</p>
        </div>
      </div>
    );
  }

  if (!locus) {
    return (
      <div className="sgd-page">
        <div className="error-page">
          <h1>{notFound ? 'Gene Not Found' : 'SGD Unavailable'}</h1>
          <p className="error-message">
            {notFound
              ? <>The identifier <strong>&quot;{id}&quot;</strong> was not found in <em>Saccharomyces cerevisiae</em> S288C at SGD.</>
              : <>S. cerevisiae data could not be loaded from SGD right now ({error}). Please try again later.</>}
          </p>
          <div className="error-actions">
            <Link to={`/search/results?query=${encodeURIComponent(id)}`} className="btn-search">Search CGD</Link>
          </div>
        </div>
      </div>
    );
  }

  const visibleTabs = SGD_TABS.filter((t) => !tabs || t.id === 'summary' || tabs[t.flag]);
  const TabComponent = activeTab.component;
  const sgdUrl = `${SGD_SITE}/locus/${locus.sgdid}${activeTab.path ? `/${activeTab.path}` : ''}`;

  return (
    <div className="sgd-page">
      <div className="sgd-source-banner">
        <span>
          <em>Saccharomyces cerevisiae</em> S288C gene. Data shown live from the{' '}
          <a href={SGD_SITE} target="_blank" rel="noopener noreferrer">Saccharomyces Genome Database (SGD)</a>.
        </span>
        <a href={sgdUrl} target="_blank" rel="noopener noreferrer" className="sgd-view-at-sgd">View this page at SGD &#x2197;</a>
      </div>

      <ScOrganismSelector sgdid={locus.sgdid} />

      <nav className="sgd-tab-nav">
        <ul className={`tabs ${visibleTabs.length > 10 ? 'sgd-tabs_small' : 'sgd-tabs'}`}>
          {visibleTabs.map((t) => (
            <li key={t.id} className={`tab-title${t.id === activeTab.id ? ' active' : ''}`}>
              <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}${t.path ? `/${t.path}` : ''}`}><span>{t.label}</span></Link>
            </li>
          ))}
        </ul>
        <div className="sgd-tab-shadow" />
      </nav>

      <Suspense fallback={<p className="sgd-loading">Loading…</p>}>
        <TabComponent locus={locus} tabs={tabs} />
      </Suspense>
    </div>
  );
}

export default SgdLocusPage;
