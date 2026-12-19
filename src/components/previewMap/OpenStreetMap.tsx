import React, {createContext, forwardRef, useCallback, useLayoutEffect, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState} from 'react';
import {Linking, PanResponder, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ViewProps} from 'react-native';
import {Image} from 'expo-image';
import * as GPS from 'expo-location';
import Svg, {Circle as Ring, Polygon as Area, Polyline as Line} from 'react-native-svg';
import {cameraRegion, coordinate, fit, fromRegion, scale, screen, valid, visibleTiles, zoomLevel,
  type Camera, type Location, type Point, type Region, type Size} from './projection';

type Viewport = {camera: Camera; size: Size};
const MapContext = createContext<Viewport | null>(null);
const headers = {'User-Agent': 'Wantiss-Android-Preview/1.10 (com.wantiss.app)'};
const centerAnchor = {x: 0.5, y: 0.5};

function Tile({uri, left, top, side}: Omit<ReturnType<typeof visibleTiles>[number], 'key'>) {
  const [failed, setFailed] = useState(false);
  const source = useMemo(() => ({uri, headers}), [uri]);
  const style = {position: 'absolute' as const, left, top, width: side + 0.5, height: side + 0.5};
  return failed ? <View style={[style, styles.error]}><Text>Map tile unavailable</Text></View>
    : <Image source={source} cachePolicy="memory-disk" style={style} onError={() => setFailed(true)} />;
}

type Pin = {
  coordinate: Location; title?: string; description?: string; children?: React.ReactNode; pinColor?: string;
  rotation?: number; opacity?: number; anchor?: Point; zIndex?: number; onPress?: () => void;
};

export function Marker({coordinate: ll, children, pinColor, title, description, onPress, rotation, anchor, opacity, zIndex}: Pin) {
  const viewport = useContext(MapContext);
  const [info, setInfo] = useState(false);
  const [bounds, setBounds] = useState({width: 0, height: 0});
  if (!viewport || !valid(ll)) return null;
  const p = screen(ll, viewport.camera, viewport.size);
  const a = anchor ?? (children ? {x: 0.5, y: 1} : centerAnchor);
  return <Pressable accessibilityLabel={title} onPress={onPress ?? (title ? () => setInfo(v => !v) : undefined)}
    disabled={!onPress && !title} hitSlop={6}
    onLayout={({nativeEvent: {layout}}) => setBounds(prev => prev.width === layout.width && prev.height === layout.height ? prev : {width: layout.width, height: layout.height})}
    style={{position:'absolute', left:p.x - bounds.width * a.x, top:p.y - bounds.height * a.y,
      zIndex: info ? 100 : zIndex ?? 1, opacity, transform:[{rotate: (rotation || 0) + 'deg'}]}}>
    {children ?? <View style={[styles.pin, {backgroundColor: pinColor ?? '#ca3143'}]}/>}
    {info && <View style={styles.info}><Text>{title}</Text>{!!description && <Text>{description}</Text>}</View>}
  </Pressable>;
}

type Shape = {coordinates: Location[]; strokeColor: string; strokeWidth: number; fillColor?: string};
function Geometry({coordinates, strokeColor, strokeWidth, fillColor, closed}: Shape & {closed: boolean}) {
  const v = useContext(MapContext);
  if (!v || coordinates.length < 2 || !coordinates.every(valid)) return null;
  const points = coordinates.map(ll => {
    const p = screen(ll, v.camera, v.size);
    return p.x + ',' + p.y;
  }).join(' ');
  const Path = closed ? Area : Line;
  return <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={v.size.width} height={v.size.height}>
    <Path points={points} fill={fillColor ?? 'none'} stroke={strokeColor} strokeWidth={strokeWidth} strokeLinejoin="round"/>
  </Svg>;
}

export const Polyline = (props: Shape) => <Geometry {...props} closed={false}/>;
export const Polygon = (props: Shape) => <Geometry {...props} closed/>;
export function Circle({center, radius, strokeColor, strokeWidth, fillColor}: Omit<Shape, 'coordinates'|'strokeColor'> & {center: Location; radius: number; strokeColor?: string}) {
  const v = useContext(MapContext);
  if (!v || !valid(center)) return null;
  const p = screen(center, v.camera, v.size);
  const metersPerPixel = 40075016.686 * Math.cos(center.latitude * Math.PI / 180) / scale(v.camera.zoom);
  return <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={v.size.width} height={v.size.height}>
    <Ring cx={p.x} cy={p.y} r={radius / Math.max(metersPerPixel, 0.001)} fill={fillColor} stroke={strokeColor} strokeWidth={strokeWidth}/>
  </Svg>;
}

// Woulib already requests the same base tiles and supplies its own attribution.
export function UrlTile() { return null; }

function Position({recenter}: {recenter?: (center: Location) => void}) {
  const [position, setPosition] = useState<Location>();
  useEffect(() => {
    let live = true;
    let subscription: GPS.LocationSubscription | undefined;
    async function start() {
      const permission = await GPS.getForegroundPermissionsAsync();
      if (!live || !permission.granted) return;
      subscription = await GPS.watchPositionAsync({accuracy: GPS.Accuracy.Balanced, distanceInterval: 15},
        p => { if (live) setPosition(p.coords); });
      if (!live) subscription.remove();
    }
    void start().catch(() => {});
    return () => { live = false; subscription?.remove(); };
  }, []);
  return position ? <>
    <Marker coordinate={position} pinColor="#2975d9"/>
    {recenter && <Pressable accessibilityLabel="My location" style={styles.gps} onPress={() => recenter(position)}><Text>◎</Text></Pressable>}
  </> : null;
}

type Props = ViewProps & {
  region?: Region; initialRegion?: Region; initialCamera?: Camera; onMapReady?: () => void;
  onRegionChange?: (r: Region) => void; onRegionChangeComplete?: (r: Region) => void;
  scrollEnabled?: boolean; zoomEnabled?: boolean; showsUserLocation?: boolean; showsMyLocationButton?: boolean;
  onPress?: () => void; mapType?: string;
};
function touch(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  if (!a) return null;
  return b ? {distance: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY), x:(a.pageX + b.pageX)/2, y:(a.pageY + b.pageY)/2}
    : {distance:0, x:a.pageX, y:a.pageY};
}

export default forwardRef(function OpenStreetMap(props: Props, ref) {
  const {region, initialCamera, initialRegion, style, children, onPress, onTouchStart, onTouchEnd, onTouchCancel,
    scrollEnabled = true, zoomEnabled = true, showsUserLocation, showsMyLocationButton} = props;
  const [size, setSize] = useState<Size>({width: 0, height: 0});
  const [camera, setCamera] = useState<Camera | null>(null);
  const latest = useRef(camera);
  const ready = useRef(false);
  const initial = useRef({initialCamera, initialRegion});
  const previous = useRef<ReturnType<typeof touch>>(null);
  const callbacks = useRef(props);
  useLayoutEffect(() => { callbacks.current = props; });
  const pending = useRef<((view: Size) => Camera | null) | null>(null);
  const commit = useCallback((next: Camera | null, settled = true) => {
    if (!next || !valid(next.center) || !Number.isFinite(next.zoom) || !size.width || !size.height) return;
    latest.current = next;
    setCamera(next);
    const r = cameraRegion(next, size);
    callbacks.current.onRegionChange?.(r);
    if (settled) callbacks.current.onRegionChangeComplete?.(r);
  }, [size]);
  const lat = region?.latitude, lon = region?.longitude, dy = region?.latitudeDelta, dx = region?.longitudeDelta;
  useEffect(() => {
    if (!size.width || !size.height) return;
    const r = lat != null && lon != null && dx != null && dy != null
      ? {latitude:lat, longitude:lon, longitudeDelta:dx, latitudeDelta:dy} : initial.current.initialRegion;
    const next = pending.current?.(size) ?? (r ? fromRegion(r, size) : initial.current.initialCamera);
    pending.current = null;
    if (next) {
      latest.current = next;
      setCamera(next);
    }
  }, [lat, lon, dx, dy, size]);
  useEffect(() => {
    if (camera && !ready.current) {
      ready.current = true;
      callbacks.current.onMapReady?.();
    }
  }, [camera]);
  const move = (target: (view: Size) => Camera | null) => {
    if (size.width && size.height) commit(target(size));
    else pending.current = target;
  };
  useImperativeHandle(ref, () => ({
    animateToRegion: (r: Region) => move(view => fromRegion(r, view)),
    animateCamera: (c: Camera) => move(() => ({...c, zoom: zoomLevel(c.zoom)})),
    fitToCoordinates: (pts: Location[], opts?: {edgePadding?: Parameters<typeof fit>[2]}) => move(view => fit(pts, view, opts?.edgePadding)),
    getCamera: async () => latest.current,
    coordinateForPoint: async (p: Point) => {
      if (!latest.current) throw Error('Map layout pending');
      return coordinate(p, latest.current, size);
    },
  }));
  const finish = useCallback(() => {
    previous.current = null;
    if (latest.current) callbacks.current.onRegionChangeComplete?.(cameraRegion(latest.current, size));
  }, [size]);
  const grant = useCallback((e: GestureResponderEvent) => { previous.current = touch(e); }, []);
  const drag = useCallback((e: GestureResponderEvent) => {
      const before = previous.current, now = touch(e), current = latest.current;
      previous.current = now;
      if (!before || !now || !current || !!before.distance !== !!now.distance) return;
      const zoom = zoomEnabled && before.distance && now.distance ? zoomLevel(current.zoom + Math.log2(now.distance / before.distance)) : current.zoom;
      const center = coordinate({x:size.width / 2 + (scrollEnabled ? before.x - now.x : 0), y:size.height / 2 + (scrollEnabled ? before.y - now.y : 0)}, current, size);
      commit({center, zoom}, false);
  }, [scrollEnabled, zoomEnabled, size, commit]);
  const gestures = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => (scrollEnabled && Math.hypot(g.dx,g.dy) > 4) || (zoomEnabled && e.nativeEvent.touches.length > 1),
    onPanResponderGrant: grant,
    onPanResponderMove: drag,
    onPanResponderRelease: finish,
    onPanResponderTerminate: finish,
  }), [scrollEnabled, zoomEnabled, grant, drag, finish]);
  const viewport = useMemo(() => camera ? {camera, size} : null, [camera, size]);
  return <View style={[styles.map,style]} testID={props.testID} accessibilityLabel={props.accessibilityLabel}
    onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={onTouchCancel} {...gestures.panHandlers}
    onLayout={({nativeEvent:{layout:{width,height}}}) => setSize(prev => width===prev.width && height===prev.height ? prev : {width,height})}>
    {viewport && <MapContext.Provider value={viewport}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} disabled={!onPress}>
        {visibleTiles(viewport.camera,size).map(({key,...tile}) => <Tile key={key} {...tile}/>)}
      </Pressable>
      {children}
      {showsUserLocation && <Position recenter={showsMyLocationButton ? center => commit({center,zoom:16}) : undefined}/>}
      {props.mapType !== 'none' && <Text style={styles.credit} accessibilityRole="link"
        onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {})}>© OpenStreetMap contributors</Text>}
    </MapContext.Provider>}
  </View>;
});

const styles = StyleSheet.create({
  map: {overflow:'hidden',backgroundColor:'#e6ebe9'},
  pin: {width:18,height:18,borderRadius:9,borderWidth:2,borderColor:'white',elevation:3},
  error: {alignItems:'center',justifyContent:'center'},
  info: {position:'absolute',bottom:24,left:-68,width:156,padding:6,borderRadius:6,backgroundColor:'white'},
  gps: {position:'absolute',right:12,top:12,padding:10,borderRadius:22,backgroundColor:'white',zIndex:4},
  credit: {position:'absolute',bottom:4,right:5,paddingHorizontal:4,fontSize:11,color:'#293f47',backgroundColor:'#ffffffeb',zIndex:10},
});
