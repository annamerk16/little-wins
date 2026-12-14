"use client";

// Browser-only map (Leaflet needs `window`); WinsMap loads it with ssr: false.
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { CATEGORY_COLORS, CATEGORY_LABELS } from "./category-colors";
import { spotFill, type MapSpot } from "./map-data";

const WORLD: L.LatLngTuple = [20, 0];
const DOT = 16;

function dotIcon(spot: MapSpot) {
  const count = spot.wins.length;
  // Values here are our own colors and a number — no user text in the HTML.
  const badge = count > 1
    ? `<span style="position:absolute;top:-9px;right:-11px;min-width:16px;padding:0 4px;border-radius:9999px;background:#1e2b1b;color:#fff;font:700 11px/16px system-ui,sans-serif;text-align:center">${count}</span>`
    : "";
  return L.divIcon({
    className: "",
    iconSize: [DOT, DOT],
    iconAnchor: [DOT / 2, DOT / 2],
    popupAnchor: [0, -DOT / 2],
    html: `<span style="position:relative;display:block;width:${DOT}px;height:${DOT}px;border-radius:9999px;background:${spotFill(spot)};box-shadow:0 0 0 2px #fff,0 1px 5px rgba(30,43,27,.5)">${badge}</span>`,
  });
}

function FitView({ spots }: { spots: MapSpot[] }) {
  const map = useMap();
  useEffect(() => {
    if (spots.length === 0) map.setView(WORLD, 2);
    else if (spots.length === 1) map.setView([spots[0].latitude, spots[0].longitude], 13);
    else map.fitBounds(L.latLngBounds(spots.map((s) => [s.latitude, s.longitude])), { padding: [40, 40], maxZoom: 14 });
  }, [map, spots]);
  return null;
}

function SpotMarker({ spot }: { spot: MapSpot }) {
  const icon = useMemo(() => dotIcon(spot), [spot]);
  const first = spot.wins[0];
  const title = spot.wins.length === 1
    ? `${CATEGORY_LABELS[first.category]}: ${first.reflection}`
    : `${spot.wins.length} wins at this spot`;

  return (
    <Marker position={[spot.latitude, spot.longitude]} icon={icon} title={title} keyboard>
      <Popup>
        <ul className="m-0 max-h-60 list-none space-y-3 overflow-y-auto p-0">
          {spot.wins.map((win) => (
            <li key={win.id} className="space-y-1">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#2b4a27]">
                <span aria-hidden="true" className="inline-block size-2.5 rounded-full" style={{ background: CATEGORY_COLORS[win.category] }} />
                {CATEGORY_LABELS[win.category]}
              </span>
              <span className="block text-[15px] leading-snug text-[#1e2b1b]">{win.reflection}</span>
              <time dateTime={win.createdAt} className="block text-xs text-[#556251]">
                {new Date(win.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
              </time>
            </li>
          ))}
        </ul>
      </Popup>
    </Marker>
  );
}

export default function LeafletMap({ spots }: { spots: MapSpot[] }) {
  return (
    <MapContainer center={WORLD} zoom={2} scrollWheelZoom={false} worldCopyJump className="size-full">
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <FitView spots={spots} />
      {spots.map((spot) => <SpotMarker key={spot.key} spot={spot} />)}
    </MapContainer>
  );
}
