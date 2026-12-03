import React from 'react';
import { CgdPublicationList } from '../data/cgdPublications';
import './InfoPages.css';

function CGDPublicationsPage() {
  return (
    <div className="info-page">
      <div className="info-page-content">
        <h1>CGD Publications</h1>
        <hr />

        <section className="cite-section">
          <CgdPublicationList />
        </section>
      </div>
    </div>
  );
}

export default CGDPublicationsPage;
