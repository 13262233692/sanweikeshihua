import React, { useRef, useState, useCallback, useMemo } from 'react';
import DeckGL from '@deck.gl/core';
import { GlobeView } from '@deck.gl/core';
import { ScatterplotLayer, LineLayer, TextLayer } from '@deck.gl/layers';
import { SphereGeometry } from '@luma.gl/core';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';

const EARTH_RADIUS = 6371000;

const GRID_POINTS = (() => {
  const points = [];
  for (let lat = -80; lat <= 80; lat += 20) {
    for (let lon = -180; lon <= 180; lon += 30) {
      points.push({ lat, lon });
    }
  }
  return points;
})();

const SPHERE_MESH = new SphereGeometry({
  radius: EARTH_RADIUS,
  nlat: 64,
  nlong: 64
});

const getColorByProgress = (progress) => {
  const r = Math.floor(255 * progress);
  const g = Math.floor(100 + 155 * (1 - progress));
  const b = Math.floor(200 + 55 * (1 - progress));
  return [r, g, b, 255];
};

const KeplerMap = ({ trailData, pathData, currentPoint }) => {
  const deckRef = useRef(null);
  const [viewState, setViewState] = useState({
    latitude: 0,
    longitude: 0,
    zoom: 0,
    bearing: 0,
    pitch: 0,
    minZoom: -2,
    maxZoom: 10
  });

  const handleViewStateChange = useCallback(({ viewState }) => {
    setViewState(viewState);
  }, []);

  const layers = useMemo(() => {
    const baseLayers = [
      new SimpleMeshLayer({
        id: 'earth-sphere',
        data: [{ position: [0, 0, 0] }],
        mesh: SPHERE_MESH,
        getPosition: d => d.position,
        getColor: [30, 80, 140, 255],
        material: {
          ambient: 0.3,
          diffuse: 0.6,
          shininess: 32,
          specularColor: [255, 255, 255]
        }
      }),

      new ScatterplotLayer({
        id: 'reference-grid-points',
        data: GRID_POINTS,
        getPosition: d => [d.lon, d.lat, 100000],
        getRadius: 10000,
        getFillColor: [50, 100, 150, 80],
        radiusUnits: 'meters'
      })
    ];

    if (pathData.length > 0) {
      baseLayers.push(
        new LineLayer({
          id: 'trail-lines',
          data: pathData,
          getSourcePosition: d => [d.path[0][0], d.path[0][1], 200000],
          getTargetPosition: d => [d.path[1][0], d.path[1][1], 200000],
          getColor: d => getColorByProgress(d.progress),
          getWidth: 3,
          widthUnits: 'pixels',
          widthMinPixels: 2,
          widthMaxPixels: 6
        })
      );
    }

    if (trailData.length > 0) {
      baseLayers.push(
        new ScatterplotLayer({
          id: 'trail-points',
          data: trailData,
          getPosition: d => [d.paleolon, d.paleolat, 250000],
          getRadius: d => d.progress === 1 ? 150000 : 80000,
          getFillColor: d => getColorByProgress(d.progress),
          radiusUnits: 'meters',
          radiusMinPixels: 3,
          radiusMaxPixels: 15
        })
      );
    }

    if (currentPoint) {
      baseLayers.push(
        new ScatterplotLayer({
          id: 'current-point-glow',
          data: [currentPoint],
          getPosition: d => [d.paleolon, d.paleolat, 300000],
          getRadius: 300000,
          getFillColor: [255, 200, 100, 100],
          radiusUnits: 'meters'
        }),
        new ScatterplotLayer({
          id: 'current-point',
          data: [currentPoint],
          getPosition: d => [d.paleolon, d.paleolat, 350000],
          getRadius: 200000,
          getFillColor: [255, 100, 50, 255],
          radiusUnits: 'meters',
          radiusMinPixels: 8,
          radiusMaxPixels: 20
        }),
        new TextLayer({
          id: 'current-age-label',
          data: [currentPoint],
          getPosition: d => [d.paleolon, d.paleolat, 500000],
          getText: d => `${d.age_ma.toFixed(1)} Ma`,
          getSize: 24,
          getColor: [255, 255, 255, 255],
          getTextAnchor: 'middle',
          getAlignmentBaseline: 'bottom',
          sizeUnits: 'pixels'
        })
      );
    }

    return baseLayers;
  }, [trailData, pathData, currentPoint]);

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <DeckGL
        ref={deckRef}
        viewState={viewState}
        onViewStateChange={handleViewStateChange}
        controller={{
          type: GlobeView,
          dragRotate: true,
          dragPan: false,
          scrollZoom: true,
          doubleClickZoom: true,
          touchZoom: true,
          touchRotate: true
        }}
        layers={layers}
        views={new GlobeView({ id: 'globe', controller: true })}
        style={{ width: '100%', height: '100%' }}
        parameters={{
          clearColor: [5, 10, 20, 255]
        }}
      />
    </div>
  );
};

export default React.memo(KeplerMap);
