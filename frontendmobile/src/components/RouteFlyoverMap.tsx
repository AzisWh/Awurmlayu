import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';
import type { PreparedFlyoverTrack } from '../utils/flyoverGeometry';

export type FlyoverCameraMode = '3d' | '2d';
export type FlyoverMapTheme = 'dark' | 'light';
export type FlyoverSpeed = 1 | 2 | 4;

export interface FlyoverTelemetryEvent {
  progress: number;
  isPlaying: boolean;
  finished: boolean;
}

export interface RouteFlyoverMapHandle {
  play: () => void;
  pause: () => void;
  replay: () => void;
  seek: (progress: number) => void;
}

interface RouteFlyoverMapProps {
  track: PreparedFlyoverTrack;
  mapTheme: FlyoverMapTheme;
  cameraMode: FlyoverCameraMode;
  speed: FlyoverSpeed;
  autoPlay: boolean;
  initialProgress?: number;
  bottomPadding: number;
  onTelemetry?: (event: FlyoverTelemetryEvent) => void;
  onReady?: () => void;
}

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

export const RouteFlyoverMap = forwardRef<RouteFlyoverMapHandle, RouteFlyoverMapProps>(
  function RouteFlyoverMap(
    {
      track,
      mapTheme,
      cameraMode,
      speed,
      autoPlay,
      initialProgress = 0,
      bottomPadding,
      onTelemetry,
      onReady,
    },
    ref,
  ) {
    const webViewRef = useRef<WebViewHandle | null>(null);
    const readyRef = useRef(false);
    const pendingCameraModeRef = useRef<FlyoverCameraMode>(cameraMode);
    const pendingSpeedRef = useRef<FlyoverSpeed>(speed);
    const pendingBottomPadRef = useRef<number>(bottomPadding);

    pendingCameraModeRef.current = cameraMode;
    pendingSpeedRef.current = speed;
    pendingBottomPadRef.current = bottomPadding;

    const inject = (code: string) => {
      if (!readyRef.current || !webViewRef.current) return;
      webViewRef.current.injectJavaScript(`${code}; true;`);
    };

    useImperativeHandle(ref, () => ({
      play: () => inject('window.flyover && window.flyover.play()'),
      pause: () => inject('window.flyover && window.flyover.pause()'),
      replay: () => inject('window.flyover && window.flyover.replay()'),
      seek: (progress: number) => {
        const clamped = Math.max(0, Math.min(1, progress));
        inject(`window.flyover && window.flyover.seek(${clamped})`);
      },
    }));

    const styleUrl =
      mapTheme === 'dark'
        ? 'https://tiles.openfreemap.org/styles/dark'
        : 'https://tiles.openfreemap.org/styles/liberty';

    const bgColor = mapTheme === 'dark' ? '#181715' : '#EFEEEA';
    const accentColor = '#FF5A1F';
    const startColor = mapTheme === 'dark' ? '#B8F22C' : '#1B6B3A';
    const casingColor = mapTheme === 'dark' ? '#181715' : '#FFFFFF';
    const ghostColor = mapTheme === 'dark' ? '#F4EFE4' : '#181715';
    const milestoneBg = mapTheme === 'dark' ? '#181715' : '#FFFFFF';
    const milestoneText = mapTheme === 'dark' ? '#F4EFE4' : '#181715';
    const milestoneBorder = mapTheme === 'dark' ? 'rgba(244,239,228,0.28)' : 'rgba(24,23,21,0.22)';

    const serializedTrack = useMemo(
      () =>
        JSON.stringify({
          coordinates: track.coordinates,
          cumulativeMeters: track.cumulativeMeters,
          totalMeters: track.totalMeters,
          milestones: track.milestones,
          baseDurationSeconds: track.baseDurationSeconds,
        }),
      [track],
    );

    const html = useMemo(() => {
      const startCoord = track.coordinates[0] ?? [110.4229, -6.9904];
      const safeInitProgress = Math.max(0, Math.min(1, initialProgress));
      return `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
    <style>
      html, body, #map {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: ${bgColor};
        overflow: hidden;
      }
      .dot {
        width: 14px;
        height: 14px;
        border-radius: 999px;
        border: 3px solid #ffffff;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
      }
      .dot-start {
        background: ${startColor};
      }
      .dot-finish {
        background: ${accentColor};
        opacity: 0;
        transform: scale(0.6);
        transition: opacity 240ms ease, transform 240ms ease;
      }
      .dot-finish.visible {
        opacity: 1;
        transform: scale(1);
      }
      .runner-wrap {
        width: 34px;
        height: 34px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .runner-halo {
        position: absolute;
        width: 34px;
        height: 34px;
        border-radius: 999px;
        background: rgba(255, 90, 31, 0.30);
      }
      .runner-core {
        position: relative;
        width: 18px;
        height: 18px;
        border-radius: 999px;
        background: ${accentColor};
        border: 3px solid #ffffff;
        box-shadow: 0 3px 12px rgba(0, 0, 0, 0.55);
      }
      .km-pill {
        padding: 2px 7px;
        border-radius: 6px;
        background: ${milestoneBg};
        color: ${milestoneText};
        border: 1.5px solid ${milestoneBorder};
        font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.4px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.32);
        opacity: 0;
        transform: scale(0.72) translateY(4px);
        transition: opacity 220ms ease, transform 220ms ease;
        pointer-events: none;
      }
      .km-pill.visible {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
      .maplibregl-ctrl-attrib {
        display: none !important;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
    <script>
      (function () {
        var TRACK = ${serializedTrack};
        var COORDS = TRACK.coordinates || [];
        var CUM = TRACK.cumulativeMeters || [];
        var TOTAL = TRACK.totalMeters || 0;
        var MILESTONES = TRACK.milestones || [];
        var BASE_DURATION = TRACK.baseDurationSeconds || 16;

        var cameraMode = '${cameraMode}';
        var speed = ${speed};
        var bottomPad = ${Math.round(bottomPadding)};
        var autoPlay = ${autoPlay ? 'true' : 'false'};

        var progress = ${safeInitProgress};
        var isPlaying = false;
        var finished = progress >= 1;
        var lastFrameTs = null;
        var lastPostTs = 0;
        var rafId = null;
        var smoothedBearing = 0;
        var hasBearingInit = false;
        var isCameraTransitioning = false;
        var finaleTriggered = false;

        var startMarker = null;
        var finishMarker = null;
        var finishEl = null;
        var runnerMarker = null;
        var milestoneEls = [];
        var routeBounds = null;

        if (COORDS.length > 0) {
          routeBounds = COORDS.reduce(function (b, c) {
            return b.extend(c);
          }, new maplibregl.LngLatBounds(COORDS[0], COORDS[0]));
        }

        function computeBearing(from, to) {
          var rad = Math.PI / 180;
          var lat1 = from[1] * rad;
          var lat2 = to[1] * rad;
          var dLng = (to[0] - from[0]) * rad;
          var y = Math.sin(dLng) * Math.cos(lat2);
          var x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
          if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) return smoothedBearing;
          return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
        }

        function lerpAngle(cur, target, alpha) {
          var delta = ((target - cur + 540) % 360) - 180;
          return (cur + delta * alpha + 360) % 360;
        }

        function sampleAtDist(dist) {
          if (COORDS.length === 0) return { lngLat: [${startCoord[0]}, ${startCoord[1]}], segIdx: 0 };
          if (COORDS.length === 1 || TOTAL <= 0) return { lngLat: COORDS[0], segIdx: 0 };
          var d = Math.max(0, Math.min(TOTAL, dist));
          var low = 0;
          var high = CUM.length - 2;
          while (low < high) {
            var mid = (low + high) >> 1;
            if (CUM[mid + 1] < d) low = mid + 1;
            else high = mid;
          }
          var s0 = CUM[low];
          var s1 = CUM[low + 1];
          var frac = Math.max(0, Math.min(1, (d - s0) / Math.max(1e-6, s1 - s0)));
          var p0 = COORDS[low];
          var p1 = COORDS[low + 1];
          return {
            lngLat: [p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac],
            segIdx: low
          };
        }

        function buildPartialCoords(segIdx, headLngLat) {
          if (COORDS.length === 0) return [];
          var slice = COORDS.slice(0, segIdx + 1);
          slice.push(headLngLat);
          return slice;
        }

        function computeTargetBearing(targetDist, curLngLat) {
          var lookAhead = Math.max(25, Math.min(95, TOTAL * 0.12));
          if (targetDist + 5 < TOTAL) {
            var ahead = sampleAtDist(Math.min(TOTAL, targetDist + lookAhead));
            return computeBearing(curLngLat, ahead.lngLat);
          }
          var behind = sampleAtDist(Math.max(0, targetDist - 25));
          return computeBearing(behind.lngLat, curLngLat);
        }

        function postTelemetry(force) {
          var now = performance.now();
          if (!force && now - lastPostTs < 80) return;
          lastPostTs = now;
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'TELEMETRY',
              progress: progress,
              isPlaying: isPlaying,
              finished: finished
            }));
          }
        }

        function fitOverview(pitch, bearing, duration) {
          if (!routeBounds) return;
          map.fitBounds(routeBounds, {
            pitch: pitch,
            bearing: bearing,
            padding: {
              top: 96,
              bottom: Math.max(110, bottomPad + 28),
              left: 38,
              right: 38
            },
            maxZoom: 16.8,
            duration: duration
          });
        }

        function renderState(dtSec, forceCameraJump) {
          if (COORDS.length < 2 || TOTAL <= 0) return;
          var targetDist = progress * TOTAL;
          var sample = sampleAtDist(targetDist);
          var partial = buildPartialCoords(sample.segIdx, sample.lngLat);

          var activeSrc = map.getSource('active-route');
          if (activeSrc) {
            activeSrc.setData({
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: partial }
            });
          }

          if (runnerMarker) {
            runnerMarker.setLngLat(sample.lngLat);
          }

          for (var i = 0; i < milestoneEls.length; i++) {
            var m = milestoneEls[i];
            if (progress >= m.progress) m.el.classList.add('visible');
            else m.el.classList.remove('visible');
          }

          if (finishEl) {
            if (progress >= 0.995) finishEl.classList.add('visible');
            else finishEl.classList.remove('visible');
          }

          var rawBearing = computeTargetBearing(targetDist, sample.lngLat);
          if (!hasBearingInit) {
            smoothedBearing = rawBearing;
            hasBearingInit = true;
          } else {
            var alpha = forceCameraJump ? 1 : Math.min(1, Math.max(0.03, dtSec * 2.4));
            smoothedBearing = lerpAngle(smoothedBearing, rawBearing, alpha);
          }

          if (cameraMode === '3d' && !isCameraTransitioning && !finaleTriggered) {
            map.jumpTo({
              center: sample.lngLat,
              zoom: 16.1,
              pitch: 58,
              bearing: smoothedBearing,
              padding: { top: 84, bottom: bottomPad, left: 0, right: 0 }
            });
          }
        }

        function tick(ts) {
          if (!isPlaying) {
            rafId = null;
            return;
          }
          if (lastFrameTs === null) lastFrameTs = ts;
          var dtSec = Math.min(0.1, Math.max(0, (ts - lastFrameTs) / 1000));
          lastFrameTs = ts;

          var effectiveDuration = BASE_DURATION / speed;
          progress = Math.min(1, progress + dtSec / Math.max(1, effectiveDuration));
          renderState(dtSec, false);

          if (progress >= 1) {
            isPlaying = false;
            finished = true;
            rafId = null;
            if (cameraMode === '3d' && !finaleTriggered) {
              finaleTriggered = true;
              fitOverview(30, smoothedBearing * 0.25, 1300);
            }
            postTelemetry(true);
            return;
          }

          postTelemetry(false);
          rafId = requestAnimationFrame(tick);
        }

        function startPlayback() {
          if (COORDS.length < 2) return;
          if (progress >= 1) {
            progress = 0;
            finished = false;
            finaleTriggered = false;
            hasBearingInit = false;
            renderState(0, true);
          }
          finaleTriggered = false;
          isPlaying = true;
          lastFrameTs = null;
          postTelemetry(true);
          if (!rafId) {
            rafId = requestAnimationFrame(tick);
          }
        }

        function pausePlayback() {
          isPlaying = false;
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          postTelemetry(true);
        }

        function replayPlayback() {
          pausePlayback();
          progress = 0;
          finished = false;
          finaleTriggered = false;
          hasBearingInit = false;
          if (cameraMode === '2d') {
            fitOverview(0, 0, 350);
          }
          renderState(0, true);
          startPlayback();
        }

        function seekTo(nextProgress) {
          progress = Math.max(0, Math.min(1, Number(nextProgress) || 0));
          finished = progress >= 1;
          finaleTriggered = false;
          renderState(0, true);
          postTelemetry(true);
        }

        function applyCameraMode(nextMode) {
          if (cameraMode === nextMode) return;
          cameraMode = nextMode;
          finaleTriggered = false;

          if (cameraMode === '2d') {
            isCameraTransitioning = false;
            fitOverview(0, 0, 650);
          } else {
            var targetDist = progress * TOTAL;
            var sample = sampleAtDist(targetDist);
            smoothedBearing = computeTargetBearing(targetDist, sample.lngLat);
            hasBearingInit = true;
            isCameraTransitioning = true;
            map.easeTo({
              center: sample.lngLat,
              zoom: 16.1,
              pitch: 58,
              bearing: smoothedBearing,
              padding: { top: 84, bottom: bottomPad, left: 0, right: 0 },
              duration: 650
            });
            setTimeout(function () {
              isCameraTransitioning = false;
            }, 670);
          }
        }

        var map = new maplibregl.Map({
          container: 'map',
          style: '${styleUrl}',
          center: [${startCoord[0]}, ${startCoord[1]}],
          zoom: cameraMode === '3d' ? 16.1 : 15,
          pitch: cameraMode === '3d' ? 58 : 0,
          bearing: 0,
          maxPitch: 68,
          attributionControl: false
        });

        map.on('load', function () {
          // Add subtle dark 3D building extrusions if style uses openmaptiles without 3D layer
          try {
            var styleObj = map.getStyle();
            var hasExtrusion = (styleObj.layers || []).some(function (l) {
              return l.type === 'fill-extrusion';
            });
            if (!hasExtrusion && map.getSource('openmaptiles')) {
              map.addLayer({
                id: 'playon-3d-buildings',
                source: 'openmaptiles',
                'source-layer': 'building',
                type: 'fill-extrusion',
                minzoom: 14,
                paint: {
                  'fill-extrusion-color': '${mapTheme === 'dark' ? '#2A2723' : '#DCD9D0'}',
                  'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
                  'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                  'fill-extrusion-opacity': ${mapTheme === 'dark' ? '0.68' : '0.55'}
                }
              });
            }
          } catch (e) {
            // Gracefully skip 3D buildings if tile source does not expose building footprints
          }

          map.addSource('ghost-route', {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: COORDS }
            }
          });
          map.addLayer({
            id: 'ghost-route-line',
            type: 'line',
            source: 'ghost-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '${ghostColor}',
              'line-width': 3.5,
              'line-opacity': 0.24,
              'line-dasharray': [2, 2]
            }
          });

          map.addSource('active-route', {
            type: 'geojson',
            data: {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: COORDS.length > 0 ? [COORDS[0]] : [] }
            }
          });
          map.addLayer({
            id: 'active-route-glow',
            type: 'line',
            source: 'active-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '${accentColor}',
              'line-width': 13,
              'line-opacity': 0.28,
              'line-blur': 4
            }
          });
          map.addLayer({
            id: 'active-route-casing',
            type: 'line',
            source: 'active-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '${casingColor}',
              'line-width': 8,
              'line-opacity': 0.85
            }
          });
          map.addLayer({
            id: 'active-route-line',
            type: 'line',
            source: 'active-route',
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '${accentColor}',
              'line-width': 5,
              'line-opacity': 1
            }
          });

          if (COORDS.length > 0) {
            var sEl = document.createElement('div');
            sEl.className = 'dot dot-start';
            startMarker = new maplibregl.Marker({ element: sEl })
              .setLngLat(COORDS[0])
              .addTo(map);

            if (COORDS.length > 1) {
              finishEl = document.createElement('div');
              finishEl.className = 'dot dot-finish';
              finishMarker = new maplibregl.Marker({ element: finishEl })
                .setLngLat(COORDS[COORDS.length - 1])
                .addTo(map);
            }

            var rWrap = document.createElement('div');
            rWrap.className = 'runner-wrap';
            rWrap.innerHTML = '<div class="runner-halo"></div><div class="runner-core"></div>';
            runnerMarker = new maplibregl.Marker({ element: rWrap })
              .setLngLat(COORDS[0])
              .addTo(map);
          }

          MILESTONES.forEach(function (m) {
            var el = document.createElement('div');
            el.className = 'km-pill';
            el.textContent = m.label;
            new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
              .setLngLat(m.lngLat)
              .addTo(map);
            milestoneEls.push({ el: el, progress: m.progress });
          });

          if (cameraMode === '2d') {
            fitOverview(0, 0, 0);
          }

          renderState(0, true);

          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'READY' }));
          }

          if (autoPlay && COORDS.length >= 2 && progress < 1) {
            startPlayback();
          } else {
            if (!autoPlay && routeBounds) {
              fitOverview(cameraMode === '3d' ? 32 : 0, 0, 0);
            }
            postTelemetry(true);
          }
        });

        window.flyover = {
          play: startPlayback,
          pause: pausePlayback,
          replay: replayPlayback,
          seek: seekTo,
          setSpeed: function (nextSpeed) {
            speed = Number(nextSpeed) || 1;
          },
          setCameraMode: applyCameraMode,
          setBottomPadding: function (nextPad) {
            bottomPad = Math.max(0, Number(nextPad) || 0);
            if (cameraMode === '2d') {
              fitOverview(0, 0, 350);
            }
          }
        };
      })();
    </script>
  </body>
</html>`;
      // Rebuild WebView cleanly only when track or mapTheme changes (camera/speed/padding update live via JS bridge)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [serializedTrack, styleUrl, bgColor, startColor, casingColor, ghostColor, milestoneBg, milestoneText, milestoneBorder]);

    useEffect(() => {
      readyRef.current = false;
    }, [styleUrl, serializedTrack]);

    useEffect(() => {
      inject(`window.flyover && window.flyover.setCameraMode('${cameraMode}')`);
    }, [cameraMode]);

    useEffect(() => {
      inject(`window.flyover && window.flyover.setSpeed(${speed})`);
    }, [speed]);

    useEffect(() => {
      inject(`window.flyover && window.flyover.setBottomPadding(${Math.round(bottomPadding)})`);
    }, [bottomPadding]);

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data) as
          | { type: 'READY' }
          | { type: 'TELEMETRY'; progress: number; isPlaying: boolean; finished: boolean };

        if (msg.type === 'READY') {
          readyRef.current = true;
          inject(`window.flyover && window.flyover.setCameraMode('${pendingCameraModeRef.current}')`);
          inject(`window.flyover && window.flyover.setSpeed(${pendingSpeedRef.current})`);
          inject(
            `window.flyover && window.flyover.setBottomPadding(${Math.round(pendingBottomPadRef.current)})`,
          );
          onReady?.();
        } else if (msg.type === 'TELEMETRY') {
          onTelemetry?.({
            progress: msg.progress,
            isPlaying: msg.isPlaying,
            finished: msg.finished,
          });
        }
      } catch {
        // Ignore malformed WebView messages
      }
    };

    return (
      <View style={[styles.container, { backgroundColor: bgColor }]}>
        <TypedWebView
          ref={webViewRef}
          key={`${mapTheme}-${track.coordinates.length}`}
          source={{ html, baseUrl: 'https://playon.local' }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          onMessage={handleMessage}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
