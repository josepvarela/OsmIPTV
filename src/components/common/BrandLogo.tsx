import React from 'react';

export interface BrandLogoProps {
  onClick?: () => void;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ onClick, className = '' }) => {
  return (
    <div className={`brand-container ${className}`} onClick={onClick}>
      <img className="brand-logo-img" src="icon.png" alt="OsmTV" />
      <div className="brand-title">
        <span className="xuper">Osm</span>
        <span className="tv">TV</span>
      </div>
    </div>
  );
};
