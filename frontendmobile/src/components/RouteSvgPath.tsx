import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

interface RouteSvgPathProps {
  points: [number, number][];
  width: number;
  height: number;
  strokeColor?: string;
  glowColor?: string;
  strokeWidth?: number;
  padding?: number;
  showEndpoints?: boolean;
  startDotColor?: string;
  endDotColor?: string;
}

export function RouteSvgPath({
  points,
  width,
  height,
  strokeColor = '#FF5A1F',
  glowColor,
  strokeWidth = 3.5,
  padding = 12,
  showEndpoints = true,
  startDotColor = '#C6F432',
  endDotColor = '#FF5A1F',
}: RouteSvgPathProps) {
  const projected = useMemo(() => {
    if (!points || points.length < 2) {
      return null;
    }

    let minLat = points[0][0];
    let maxLat = points[0][0];
    let minLng = points[0][1];
    let maxLng = points[0][1];

    for (let i = 1; i < points.length; i++) {
      const [lat, lng] = points[i];
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }

    // Correct longitude scale by cos(midLat) so Semarang tracks keep real geographic proportions
    const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
    const cosLat = Math.max(0.2, Math.cos(midLatRad));

    const spanX = Math.max((maxLng - minLng) * cosLat, 1e-5);
    const spanY = Math.max(maxLat - minLat, 1e-5);

    const innerW = Math.max(10, width - padding * 2);
    const innerH = Math.max(10, height - padding * 2);
    const scale = Math.min(innerW / spanX, innerH / spanY);

    const drawnW = spanX * scale;
    const drawnH = spanY * scale;
    const offsetX = padding + (innerW - drawnW) / 2;
    const offsetY = padding + (innerH - drawnH) / 2;

    const coords = points.map(([lat, lng]) => {
      const x = offsetX + (lng - minLng) * cosLat * scale;
      const y = offsetY + (maxLat - lat) * scale;
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as [number, number];
    });

    const polylineStr = coords.map(([x, y]) => `${x},${y}`).join(' ');
    return {
      polylineStr,
      start: coords[0],
      end: coords[coords.length - 1],
    };
  }, [points, width, height, padding]);

  if (!projected) {
    return <View style={{ width, height }} />;
  }

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {glowColor ? (
        <Polyline
          points={projected.polylineStr}
          fill="none"
          stroke={glowColor}
          strokeWidth={strokeWidth * 2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={0.28}
        />
      ) : null}
      <Polyline
        points={projected.polylineStr}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {showEndpoints ? (
        <>
          <Circle
            cx={projected.start[0]}
            cy={projected.start[1]}
            r={Math.max(3.5, strokeWidth * 1.15)}
            fill={startDotColor}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
          <Circle
            cx={projected.end[0]}
            cy={projected.end[1]}
            r={Math.max(3.5, strokeWidth * 1.15)}
            fill={endDotColor}
            stroke="#FFFFFF"
            strokeWidth={1.5}
          />
        </>
      ) : null}
    </Svg>
  );
}
