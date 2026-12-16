import React, { ReactNode } from 'react';

interface PageHeroProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared hero band for every page in tools-app so spacing below the navbar
 * stays identical to the cfarfan.github.io home page in one single place.
 */
export const PageHero: React.FC<PageHeroProps> = ({ children, className = '' }) => (
  <section className="land-hero grain">
    <div className={`land-wrap page-hero-inner ${className}`}>{children}</div>
  </section>
);
