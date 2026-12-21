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
  currentPosition?: [number, number] | null;
  pinLabel?: string;
  liveFollow?: boolean;
  height?: number;
}

export function RouteMap({
  points,
  currentPosition = null,
  pinLabel,
  liveFollow = false,
  height = 280,
}: RouteMapProps) {
  const mode = useThemeStore((s) => s.mode);
  const colors = useThemeStore((s) => s.colors);
  const webViewRef = useRef<WebViewHandle | null>(null);
  const readyRef = useRef(false);

  const initialCenter: [number, number] = useMemo(() => {
    if (currentPosition) return currentPosition;
    if (points.length > 0) return points[0];
    return [-6.2088, 106.8456];
  }, []);

  const accentColor = colors.accent;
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
      html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${colors.surfaceMuted}; }
      .dot { width: 14px; height: 14px; border-radius: 999px; border: 3px solid #ffffff; box-shadow: 0 1px 4px rgba(0,0,0,0.35); }
      .dot-start { background: #1E6F4E; }
      .dot-end { background: ${accentColor}; }
      .dot-live { width: 16px; height: 16px; background: #2563EB; }
      .maplibregl-ctrl-attrib { font-size: 9px !important; opacity: 0.75; }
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
        zoom: 15,
        attributionControl: true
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
        map.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }
        });
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '${accentColor}', 'line-width': 5, 'line-opacity': 0.92 }
        });

        if (pendingPayload) {
          applyRoute(pendingPayload);
          pendingPayload = null;
        }
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage('READY');
      });

      function applyRoute(payload) {
        var pts = payload.points || [];
        var cur = payload.currentPosition || null;
        var liveFollow = !!payload.liveFollow;
        var pinLabel = payload.pinLabel || null;

        // Convert [lat, lng] -> [lng, lat] for GeoJSON / MapLibre
        var coords = pts.map(function(p) { return [p[1], p[0]]; });
        var curLngLat = cur ? [cur[1], cur[0]] : null;

        var src = map.getSource('route');
        if (src) {
          src.setData({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords }
          });
        }

        if (coords.length > 0) {
          if (!startMarker) {
            startMarker = new maplibregl.Marker({ element: makeDot('dot-start') })
              .setLngLat(coords[0])
              .addTo(map);
            if (pinLabel) {
              startMarker.setPopup(new maplibregl.Popup({ offset: 14 }).setText(pinLabel));
            }
          } else {
            startMarker.setLngLat(coords[0]);
          }
        } else if (startMarker) {
          startMarker.remove();
          startMarker = null;
        }

        if (!liveFollow && coords.length > 1) {
          var last = coords[coords.length - 1];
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

        if (liveFollow && curLngLat) {
          map.easeTo({ center: curLngLat, zoom: Math.max(map.getZoom(), 16), duration: 450 });
        } else if (!liveFollow && coords.length > 1 && !hasFitted) {
          var bounds = coords.reduce(function(b, c) { return b.extend(c); }, new maplibregl.LngLatBounds(coords[0], coords[0]));
          map.fitBounds(bounds, { padding: 36, maxZoom: 17, duration: 0 });
          hasFitted = true;
        } else if (!liveFollow && coords.length === 1 && !hasFitted) {
          map.jumpTo({ center: coords[0], zoom: 16 });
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
  }, [styleUrl, accentColor, colors.surfaceMuted]);

  const pushStateToMap = () => {
    if (!readyRef.current || !webViewRef.current) return;
    const payload = JSON.stringify({
      points,
      currentPosition,
      liveFollow,
      pinLabel: pinLabel || null,
    });
    webViewRef.current.injectJavaScript(`window.updateRoute(${payload}); true;`);
  };

  useEffect(() => {
    readyRef.current = false;
  }, [styleUrl]);

  useEffect(() => {
    pushStateToMap();
  }, [points, currentPosition, liveFollow, pinLabel]);

  return (
    <View
      style={[
        styles.container,
        {
          height,
          borderColor: colors.border,
          backgroundColor: colors.surfaceMuted,
        },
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
      {points.length === 0 && !currentPosition ? (
        <View
          pointerEvents="none"
          style={[styles.overlayChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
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
  container: {
    width: '100%',
    borderRadius: 14,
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
    fontWeight: '600',
  },
});
