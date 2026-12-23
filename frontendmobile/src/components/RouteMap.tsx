import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { useThemeStore } from '../stores/useThemeStore';

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

interface RouteMapProps {
  points: [number, number][];
  guidePoints?: [number, number][] | null;
  currentPosition?: [number, number] | null;
  pinLabel?: string;
  liveFollow?: boolean;
  height?: number;
  edgeToEdge?: boolean;
  bottomPadding?: number;
}

export function RouteMap({
  points,
  guidePoints = null,
  currentPosition = null,
  pinLabel,
  liveFollow = false,
  height = 280,
  edgeToEdge = false,
  bottomPadding = 0,
}: RouteMapProps) {
  const mode = useThemeStore((s) => s.mode);
  const colors = useThemeStore((s) => s.colors);
  const webViewRef = useRef<WebViewHandle | null>(null);
  const readyRef = useRef(false);

  const initialCenter: [number, number] = useMemo(() => {
    if (currentPosition) return currentPosition;
    if (points.length > 0) return points[0];
    if (guidePoints && guidePoints.length > 0) return guidePoints[0];
    return [-6.9904, 110.4229];
  }, []);

  const accentColor = colors.accent;
  const guideColor = mode === 'dark' ? '#38BDF8' : '#0284C7';
  const startDotColor = colors.volt;
  // OpenFreeMap: 100% free vector maps, zero API key required
  const styleUrl =
    mode === 'dark'
      ? 'https://tiles.openfreemap.org/styles/dark'
      : 'https://tiles.openfreemap.org/styles/liberty';

  const html = useMemo(() => {
    const startLat = initialCenter[0];
    const startLng = initialCenter[1];
    return `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
    <style>
      html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${colors.bg}; }
      .dot { width: 14px; height: 14px; border-radius: 999px; border: 3px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.45); }
      .dot-start { background: ${startDotColor}; }
      .dot-end { background: ${accentColor}; }
      .dot-live {
        width: 18px;
        height: 18px;
        background: ${accentColor};
        box-shadow: 0 0 0 8px rgba(255, 90, 31, 0.28), 0 2px 8px rgba(0,0,0,0.5);
      }
      .maplibregl-ctrl-attrib { font-size: 9px !important; opacity: 0.55; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
    <script>
      var map = new maplibregl.Map({
        container: 'map',
        style: '${styleUrl}',
        center: [${startLng}, ${startLat}],
        zoom: 15.5,
        attributionControl: false
      });

      var startMarker = null;
      var endMarker = null;
      var liveMarker = null;
      var hasFitted = false;
      var mapLoaded = false;
      var pendingPayload = null;

      function makeDot(cls) {
        var el = document.createElement('div');
        el.className = 'dot ' + cls;
        return el;
      }

      map.on('load', function() {
        mapLoaded = true;
        map.addSource('guide-route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }
        });
        map.addLayer({
          id: 'guide-route-glow',
          type: 'line',
          source: 'guide-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${guideColor}', 'line-width': 9, 'line-opacity': 0.22 }
        });
        map.addLayer({
          id: 'guide-route-line',
          type: 'line',
          source: 'guide-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${guideColor}', 'line-width': 4, 'line-opacity': 0.9, 'line-dasharray': [2.2, 1.4] }
        });

        map.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }
        });
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${accentColor}', 'line-width': 11, 'line-opacity': 0.26, 'line-blur': 4 }
        });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${accentColor}', 'line-width': 5, 'line-opacity': 0.96 }
        });

        if (pendingPayload) {
          applyRoute(pendingPayload);
          pendingPayload = null;
        }
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage('READY');
      });

      function applyRoute(payload) {
        var pts = payload.points || [];
        var guidePts = payload.guidePoints || [];
        var cur = payload.currentPosition || null;
        var liveFollow = !!payload.liveFollow;
        var pinLabel = payload.pinLabel || null;
        var bottomPad = payload.bottomPadding || 0;

        var coords = pts.map(function(p) { return [p[1], p[0]]; });
        var guideCoords = guidePts.map(function(p) { return [p[1], p[0]]; });
        var curLngLat = cur ? [cur[1], cur[0]] : null;

        var guideSrc = map.getSource('guide-route');
        if (guideSrc) {
          guideSrc.setData({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: guideCoords }
          });
        }

        var src = map.getSource('route');
        if (src) {
          src.setData({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords }
          });
        }

        var markerCoords = coords.length > 0 ? coords : guideCoords;

        if (markerCoords.length > 0) {
          if (!startMarker) {
            startMarker = new maplibregl.Marker({ element: makeDot('dot-start') })
              .setLngLat(markerCoords[0])
              .addTo(map);
            if (pinLabel) {
              startMarker.setPopup(new maplibregl.Popup({ offset: 14 }).setText(pinLabel));
            }
          } else {
            startMarker.setLngLat(markerCoords[0]);
          }
        } else if (startMarker) {
          startMarker.remove();
          startMarker = null;
        }

        if (!liveFollow && markerCoords.length > 1) {
          var last = markerCoords[markerCoords.length - 1];
          if (!endMarker) {
            endMarker = new maplibregl.Marker({ element: makeDot('dot-end') })
              .setLngLat(last)
              .addTo(map);
          } else {
            endMarker.setLngLat(last);
          }
        } else if (endMarker) {
          endMarker.remove();
          endMarker = null;
        }

        if (curLngLat) {
          if (!liveMarker) {
            liveMarker = new maplibregl.Marker({ element: makeDot('dot-live') })
              .setLngLat(curLngLat)
              .addTo(map);
          } else {
            liveMarker.setLngLat(curLngLat);
          }
        }

        if (liveFollow && curLngLat && coords.length > 0) {
          map.easeTo({
            center: curLngLat,
            zoom: Math.max(map.getZoom(), 16),
            padding: { top: 80, bottom: bottomPad, left: 0, right: 0 },
            duration: 450
          });
        } else if (guideCoords.length > 1 && coords.length === 0 && !hasFitted) {
          var guideBounds = guideCoords.reduce(function(b, c) { return b.extend(c); }, new maplibregl.LngLatBounds(guideCoords[0], guideCoords[0]));
          map.fitBounds(guideBounds, {
            padding: { top: 70, bottom: Math.max(60, bottomPad), left: 36, right: 36 },
            maxZoom: 16,
            duration: 0
          });
          hasFitted = true;
        } else if (liveFollow && curLngLat) {
          map.easeTo({
            center: curLngLat,
            zoom: Math.max(map.getZoom(), 16),
            padding: { top: 80, bottom: bottomPad, left: 0, right: 0 },
            duration: 450
          });
        } else if (!liveFollow && markerCoords.length > 1 && !hasFitted) {
          var bounds = markerCoords.reduce(function(b, c) { return b.extend(c); }, new maplibregl.LngLatBounds(markerCoords[0], markerCoords[0]));
          map.fitBounds(bounds, {
            padding: { top: 44, bottom: Math.max(44, bottomPad), left: 40, right: 40 },
            maxZoom: 17,
            duration: 0
          });
          hasFitted = true;
        } else if (!liveFollow && markerCoords.length === 1 && !hasFitted) {
          map.jumpTo({ center: markerCoords[0], zoom: 16 });
          hasFitted = true;
        }
      }

      window.updateRoute = function(payload) {
        if (!mapLoaded) {
          pendingPayload = payload;
          return;
        }
        applyRoute(payload);
      };
    </script>
  </body>
</html>`;
  }, [styleUrl, accentColor, guideColor, startDotColor, colors.bg]);

  const pushStateToMap = () => {
    if (!readyRef.current || !webViewRef.current) return;
    const payload = JSON.stringify({
      points,
      guidePoints: guidePoints ?? [],
      currentPosition,
      liveFollow,
      pinLabel: pinLabel || null,
      bottomPadding,
    });
    webViewRef.current.injectJavaScript(`window.updateRoute(${payload}); true;`);
  };

  useEffect(() => {
    readyRef.current = false;
  }, [styleUrl]);

  useEffect(() => {
    pushStateToMap();
  }, [points, guidePoints, currentPosition, liveFollow, pinLabel, bottomPadding]);

  return (
    <View
      style={[
        edgeToEdge ? styles.edgeContainer : styles.boxedContainer,
        !edgeToEdge && {
          height,
          borderColor: colors.border,
          backgroundColor: colors.surfaceMuted,
        },
        edgeToEdge && { backgroundColor: colors.bg },
      ]}
    >
      <TypedWebView
        ref={webViewRef}
        source={{ html, baseUrl: 'https://awurawurun.local' }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        onMessage={(e: WebViewMessageEvent) => {
          if (e.nativeEvent.data === 'READY') {
            readyRef.current = true;
            pushStateToMap();
          }
        }}
      />
      {points.length === 0 && !currentPosition && !edgeToEdge ? (
        <View
          pointerEvents="none"
          style={[
            styles.overlayChip,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.overlayText, { color: colors.inkMuted }]}>
            Waiting for GPS fix...
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  edgeContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  boxedContainer: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  overlayChip: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  overlayText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
