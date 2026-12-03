import React from 'react';
import { CgdCitation, CgdPublicationList } from '../data/cgdPublications';
import './InfoPages.css';

function HowToCitePage() {
  return (
    <div className="info-page">
      <div className="info-page-content">
        <h1>How to Cite CGD</h1>
        <hr />

        <section className="cite-section">
          <h2>CGD Citations</h2>
          <p>The basic format for citing electronic resources is:</p>
          <div className="cite-example">
            <p>
              Author's Last Name, First Name. "Title of Work." Title of Complete Work. [protocol and
              address] [path](date of message or visit).
            </p>
          </div>

          <p>The following are examples that can be used to cite CGD.</p>

          <h4>To cite CGD files obtained via the World Wide Web:</h4>
          <div className="cite-example">
            <p>
              Lew-Smith J, Weng S, and Sherlock G.
              <br />
              "<em>Candida</em> Genome Database" https://www.candidagenome.org/
              <br />
              (date information was obtained).
            </p>
          </div>

          <h4>To cite information obtained from CGD:</h4>
          <div className="cite-example">
            <p>
              <CgdCitation />
            </p>
          </div>

          <p>
            When citing information obtained in a search of CGD it should be remembered that while
            CGD strives to contain the most current and accurate data, CGD should not be used in
            citations where other primary sources of information are available.
          </p>
        </section>

        <hr />

        <section className="cite-section">
          <h2>CGD Reference List</h2>
          <CgdPublicationList />
        </section>
      </div>
    </div>
  );
}

export default HowToCitePage;
