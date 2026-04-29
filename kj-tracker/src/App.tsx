import { useState, useMemo, useEffect, useRef, Fragment } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, Tooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import './App.css'
import stationsData from './all_stations.json'
import networkStats from './network_stats.json'
import stationMetadata from './station_metadata.json'
import shapeData from './all_shapes.json'
import odFlowDataRaw from './od_flow_data.json'
import companyLogosData from './logos.json'
import { sortedDates, dateAtIndex, formatDateLabel, type DateBucket } from './lib/dateUtils'
import TrainCanvas from './TrainCanvas'

interface Station {
  id: string;
  name: string;
  lat: number;
  lon: number;
  line: string;
}

interface StationMeta {
  id: string;
  name: string;
  clean_name: string;
  interchanges: { id: string, name: string, color: string }[];
}

interface HubData {
  hub_name: string
  dates: Record<string, DateBucket>
}
const odFlowData = odFlowDataRaw as unknown as Record<string, HubData> & { _meta?: { dropped_unknown_origins: number } };

// Highly reliable Wikimedia Commons Thumbnails
const CompanyLogo = ({ src, name }: { src: string, name: string }) => {
  return <img src={src} alt={name} className="company-logo" title={name} />
};

// Major MNCs (Using reliable Wikimedia Commons URL structures)
const companyLogos: Record<string, {src: string, name: string}[]> = {
  'KJ15': [
    { src: companyLogosData.Google, name: 'Google' },
    { src: companyLogosData.Shell, name: 'Shell' },
    { src: companyLogosData.PwC, name: 'PwC' },
    { src: companyLogosData.CIMB, name: 'CIMB' }
  ],
  'KJ10': [
    { src: companyLogosData.Petronas, name: 'Petronas' },
    { src: companyLogosData.Microsoft, name: 'Microsoft' },
    { src: companyLogosData.Huawei, name: 'Huawei' }
  ],
  'KJ18': [
    { src: companyLogosData.Alibaba, name: 'Alibaba Group' },
    { src: companyLogosData.TouchNGo, name: "Touch 'n Go" }
  ],
  'KJ19': [
    { src: companyLogosData.Honeywell, name: 'Honeywell' }
  ],
  'KJ17': [
    { src: companyLogosData.Samsung, name: 'Samsung' },
    { src: companyLogosData.Accenture, name: 'Accenture' },
    { src: companyLogosData.Zurich, name: 'Zurich Insurance' }
  ]
};

// Beautiful Blue Curved Lines (Bezier)
function getBezierPoints(start: [number, number], end: [number, number], numPoints = 40): [number, number][] {
    const [lat1, lon1] = start;
    const [lat2, lon2] = end;
    const midLat = (lat1 + lat2) / 2;
    const midLon = (lon1 + lon2) / 2;
    const dLat = lat2 - lat1;
    const dLon = lon2 - lon1;
    const perpLat = -dLon;
    const perpLon = dLat;
    const controlLat = midLat + perpLat * 0.15; 
    const controlLon = midLon + perpLon * 0.15;
    const points: [number, number][] = [];
    for (let i = 0; i <= numPoints; i++) {
        const t = i / numPoints;
        const lat = (1-t)*(1-t)*lat1 + 2*(1-t)*t*controlLat + t*t*lat2;
        const lon = (1-t)*(1-t)*lon1 + 2*(1-t)*t*controlLon + t*t*lon2;
        points.push([lat, lon]);
    }
    return points;
}


function MapEffect({ activeTab, selectedStation, stations }: any) {
  const map = useMap();

  useEffect(() => {
    const fix = () => map.invalidateSize();
    fix();
    const t = window.setTimeout(fix, 250);
    window.addEventListener('resize', fix);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', fix);
    };
  }, [map]);

  useEffect(() => {
    if (activeTab === 'cbd') {
      if (selectedStation) {
        const st = stations.find((s:any) => s.id === selectedStation);
        if (st) map.flyTo([st.lat, st.lon], 13, { duration: 1.5 });
      } else {
        // Zoom IN to see the CBD corridor and logos when tab is selected initially
        map.flyTo([3.13, 101.68], 13, { duration: 1.5 });
      }
    } else {
      map.flyTo([3.14, 101.69], 12, { duration: 1.5 });
    }
  }, [activeTab, selectedStation, map, stations]);
  return null;
}

function App() {
  const [uiTimeSec, setUiTimeSec] = useState(8 * 3600); // For Network Tab
  const timeRef = useRef(8 * 3600); 
  const [isPlayingNetwork, setIsPlayingNetwork] = useState(false);

  const [uiDay, setUiDay] = useState(0); // index into the selected hub's sorted dates
  const dayRef = useRef(0);
  const [isPlayingCbd, setIsPlayingCbd] = useState(false);

  const [selectedStation, setSelectedStation] = useState<string | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'network' | 'cbd'>('network');

  const hour = Math.floor(uiTimeSec / 3600) % 24;
  const minute = Math.floor((uiTimeSec % 3600) / 60);
  const displayTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  
  const isNightMode = activeTab === 'network' ? (hour >= 19 || hour < 7) : false;
  
  useEffect(() => {
    if (isNightMode) document.body.classList.add('night-mode');
    else document.body.classList.remove('night-mode');
  }, [isNightMode]);

  const currentStats = useMemo(() => {
    return (networkStats as any[])[hour];
  }, [hour]);

  const TARGET_LINES = ['KJ', 'AG', 'PH'];

  const stations = useMemo(() => {
    return (stationsData as unknown as Station[]).filter(s => TARGET_LINES.includes(s.line));
  }, []);

  const shapes = useMemo(() => {
    const allShapes = shapeData as unknown as Record<string, [number, number][]>;
    const filteredShapes: Record<string, [number, number][]> = {};
    Object.keys(allShapes).forEach(key => {
      if (key.includes('_KJ_') || key.includes('_AG_') || key.includes('_PH_')) {
        filteredShapes[key] = allShapes[key];
      }
    });
    return filteredShapes;
  }, []);

  const metadata = stationMetadata as Record<string, StationMeta>;

  const getLineColor = (lineId: string) => {
    const colors: Record<string, string> = {
      'AG': '#e57200', 'PH': '#76232f', 'KGL': '#047940',
      'PYL': '#FFCD00', 'MR': '#84bd00', 'BRT': '#115740'
    };
    return colors[lineId] || '#D50032';
  };

  const getTphColor = (tph: number) => {
    if (tph === 0) return '#334155';
    if (tph < 15) return '#22c55e';
    if (tph < 25) return '#eab308';
    if (tph < 45) return '#f97316';
    return '#ef4444';
  };

  const KEY_HUBS = [
    'KJ1', 'KJ10', 'KJ13', 'KJ14', 'KJ15', 'KJ37',
    'AG11', 'AG3', 'AG1'
  ];

  // Animation Loop - Network Tab
  useEffect(() => {
    if (!isPlayingNetwork || activeTab !== 'network') return;
    let frameId: number;
    let lastRealTime = performance.now();
    let lastUiUpdate = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastRealTime) / 1000; 
      lastRealTime = now;
      timeRef.current = (timeRef.current + dt * 600) % 86400; // 1 real sec = 10 mins
      
      if (now - lastUiUpdate > 100) {
        setUiTimeSec(timeRef.current);
        lastUiUpdate = now;
      }
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [isPlayingNetwork, activeTab]);

  // Animation Loop - CBD Tab (Daily Timelapse)
  useEffect(() => {
    if (!isPlayingCbd || activeTab !== 'cbd' || !selectedStation || !odFlowData[selectedStation]) return;
    const dates = sortedDates(odFlowData[selectedStation].dates);
    if (dates.length === 0) return;
    const interval = setInterval(() => {
      dayRef.current = (dayRef.current + 1) % dates.length;
      setUiDay(dayRef.current);
    }, 800);
    return () => clearInterval(interval);
  }, [isPlayingCbd, activeTab, selectedStation]);

  // Initialize CBD slider to most recent date when hub is selected
  useEffect(() => {
    if (activeTab !== 'cbd' || !selectedStation || !odFlowData[selectedStation]) return;
    const dates = sortedDates(odFlowData[selectedStation].dates);
    if (dates.length === 0) return;
    dayRef.current = dates.length - 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUiDay(dates.length - 1);
  }, [activeTab, selectedStation]);

  const handleTimeSliderChange = (e: any) => {
    const val = parseInt(e.target.value);
    timeRef.current = val;
    setUiTimeSec(val);
  };
  
  const handleDaySliderChange = (e: any) => {
    const val = parseInt(e.target.value);
    dayRef.current = val;
    setUiDay(val);
  };

  const stationChartData = useMemo(() => {
    if (!selectedStation) return [];
    return (networkStats as any[]).map((entry: any, index: number) => ({
      hour: index,
      tph: entry.stations[selectedStation] || 0
    }));
  }, [selectedStation]);

  const stationsToRender = useMemo(() => {
    if (activeTab === 'cbd') {
      // For CBD flow view, we render all stations, but emphasize CBD hubs.
      return stations;
    }
    return stations;
  }, [stations, activeTab]);

  const renderSidebar = () => {
    if (activeTab === 'cbd') {
      if (!selectedStation || !odFlowData[selectedStation]) {
        return (
          <div className="sidebar open">
            <div className="sidebar-header">
              <div>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>CBD Flows</h2>
                <span style={{ fontSize: '0.8rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>
                  Select a Hub Station
                </span>
              </div>
            </div>
            <p>Select any of the major CBD stations on the map to visualize where its commuters originate from across the Klang Valley network.</p>
            <p style={{ fontSize: '0.7rem', opacity: 0.6, marginTop: '24px' }}>
              Source: data.gov.my (ridership_od_rapidrail_daily)
            </p>
          </div>
        );
      }

      const hub = odFlowData[selectedStation];
      const dates = sortedDates(hub.dates);
      const selectedDate = dateAtIndex(dates, uiDay);
      const dayBucket = hub.dates[selectedDate];
      const hasArrivals = dayBucket && dayBucket.total_arrivals > 0;

      return (
        <div className={`sidebar ${selectedStation ? 'open' : ''}`}>
          <div className="sidebar-header">
            <div>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{hub.hub_name}</h2>
              <span style={{ fontSize: '0.8rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>
                CBD Flow Ridership
              </span>
            </div>
            <button className="close-btn" onClick={() => setSelectedStation(null)}>&times;</button>
          </div>

          <div style={{ background: 'var(--controls-border)', padding: '16px', borderRadius: '12px', marginBottom: '24px' }}>
            <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--text)', fontWeight: 600 }}>
              Arrivals on {formatDateLabel(selectedDate)}
            </div>
            {hasArrivals ? (
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: '800', color: '#3b82f6' }}>
                  {dayBucket.total_arrivals.toLocaleString()}
                </span>
                <span style={{ fontSize: '1rem', fontWeight: '500' }}>Pax</span>
              </div>
            ) : (
              <div style={{ fontSize: '1rem', color: '#f59e0b', fontWeight: 'bold', marginTop: '4px' }}>
                No recorded arrivals on this date
              </div>
            )}
          </div>

          <h3>Top Origins to {hub.hub_name}</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', maxHeight: '35vh', paddingRight: '8px' }}>
            {dayBucket?.origins.slice(0, 15).map((org, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--controls-border)', paddingBottom: '8px' }}>
                <span style={{ fontWeight: 500 }}>{org.station_name}</span>
                <span style={{ color: 'var(--accent)', fontWeight: 'bold' }}>{org.volume.toLocaleString()}</span>
              </div>
            ))}
          </div>

          <p style={{ fontSize: '0.7rem', opacity: 0.6, marginTop: '24px' }}>
            Source: data.gov.my (ridership_od_rapidrail_daily)
          </p>
        </div>
      );
    }

    if (!selectedStation || !metadata[selectedStation]) return null;
    const meta = metadata[selectedStation];
    const currentTph = currentStats.stations[selectedStation] || 0;

    return (
      <div className={`sidebar ${selectedStation ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>{meta.clean_name}</h2>
            <span style={{ fontSize: '0.8rem', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '1px' }}>
              Station ID: {selectedStation}
            </span>
          </div>
          <button className="close-btn" onClick={() => setSelectedStation(null)}>&times;</button>
        </div>

        <div style={{ background: 'var(--controls-border)', padding: '16px', borderRadius: '12px', marginBottom: '24px' }}>
          <div style={{ fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--text)', fontWeight: 600 }}>Frequency at {displayTime}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
             <span style={{ fontSize: '2.5rem', fontWeight: '900', color: getTphColor(currentTph) }}>{currentTph}</span>
             <span style={{ fontSize: '1rem', fontWeight: '600' }}>Trains / Hour</span>
          </div>
        </div>

        {meta.interchanges.length > 0 && (
          <div className="interchanges">
            <h3>Interchanges</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {meta.interchanges.map(int => (
                <span key={int.id} className="pill" style={{ backgroundColor: int.color }}>
                  {int.name}
                </span>
              ))}
            </div>
          </div>
        )}
        
        <div className="peak-chart-container">
          <h3>24-Hour Scheduled Frequency</h3>
          <div className="peak-chart">
            {stationChartData.map((data, idx) => (
              <div key={idx} className="chart-bar-wrapper">
                <div 
                  className="chart-bar" 
                  style={{ 
                    height: `${Math.max(2, (data.tph / 45) * 100)}%`,
                    backgroundColor: idx === hour ? 'var(--text-h)' : getTphColor(data.tph)
                  }}
                  title={`${idx}:00 - ${data.tph} TPH`}
                ></div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text)', marginTop: '4px' }}>
            <span>00:00</span>
            <span>12:00</span>
            <span>23:00</span>
          </div>
        </div>
      </div>
    );
  };

return (
  <div className="container">
    {showInfoModal && (
      <div className="modal-backdrop" onClick={() => setShowInfoModal(false)}>
        <div className="modal-content" onClick={e => e.stopPropagation()}>
          <h2>About Network Frequency</h2>
          <p>This dashboard visualizes <strong>Trains Per Hour (TPH)</strong> across the Klang Valley LRT network.</p>
          <p>Unlike simple maps, this reveals the true bottlenecks of the city: where multiple lines merge and where "Short Turn" services create high-frequency zones in the urban core.</p>
          <p><em>Source: Derived from GTFS schedules and RapidKL operating headways.</em></p>
          <button className="modal-close" onClick={() => setShowInfoModal(false)}>Got it</button>
        </div>
      </div>
    )}

    {/* Title layout fixed to prevent overlapping sidebar */}
    <div className="dashboard-title">
      <div className="title-container">
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path></svg>
          <div>
            <h1>Klang Valley LRT Tracker</h1>
            <div style={{ fontSize: '0.75rem', color: 'var(--text)', marginTop: '4px', fontWeight: 600, letterSpacing: '0.5px' }}>
              KELANA JAYA • AMPANG • SRI PETALING
            </div>
          </div>
        </div>
        
        {/* Clean, tightly grouped tab toggles */}
        <div className="title-tabs">
          <button 
            className={`title-tab-btn ${activeTab === 'network' ? 'active' : 'inactive'}`}
            onClick={() => { setActiveTab('network'); setSelectedStation(null); setIsPlayingCbd(false); }}
          >Network Map</button>
          <button 
            className={`title-tab-btn ${activeTab === 'cbd' ? 'active' : 'inactive'}`}
            onClick={() => { setActiveTab('cbd'); setSelectedStation(null); setIsPlayingNetwork(false); }}
          >CBD Catchment</button>
        </div>
      </div>
    </div>

      <div className="layout">
        <main className="main-content">
          <MapContainer center={[3.14, 101.69]} zoom={12} zoomControl={false} style={{ height: '100%', width: '100%', background: 'transparent' }}>
            <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" attribution="&copy; CARTO" />
            
            <MapEffect activeTab={activeTab} selectedStation={selectedStation} stations={stations} />

            {Object.keys(shapes).map(shapeKey => (
              <Polyline key={shapeKey} positions={shapes[shapeKey] as any} color={activeTab === 'cbd' ? '#94a3b8' : getLineColor(shapeKey.split('_')[1])} weight={2} opacity={activeTab === 'cbd' ? 0.3 : 0.15} />
            ))}

            {activeTab === 'network' && <TrainCanvas timeRef={timeRef} activeLiveAlert={null} />}

            {/* CBD Focus OD Lines (Beautiful Blue Arcs) */}
            {activeTab === 'cbd' && selectedStation && odFlowData[selectedStation] && (() => {
              const hub = odFlowData[selectedStation];
              const dates = sortedDates(hub.dates);
              const selectedDate = dateAtIndex(dates, uiDay);
              const dayBucket = hub.dates[selectedDate];
              if (!dayBucket) return null;
              return dayBucket.origins.map((org, idx) => {
                const hubStation = stationsToRender.find(s => s.id === selectedStation);
                if (!hubStation) return null;
                const weight = Math.max(1, Math.min(8, org.volume / 200));
                if (org.volume < 50) return null;
                const curvePoints = getBezierPoints([org.lat, org.lon], [hubStation.lat, hubStation.lon]);
                return (
                  <Fragment key={`od-${idx}`}>
                    <Polyline
                      positions={curvePoints}
                      color="#3b82f6"
                      weight={weight}
                      opacity={0.6}
                      className="od-flow-line"
                    />
                    <CircleMarker
                      center={[org.lat, org.lon]}
                      radius={Math.max(2, weight / 1.5)}
                      fillColor="#3b82f6"
                      color="#fff"
                      weight={1.5}
                      fillOpacity={0.9}
                    >
                      <Tooltip direction="top"><strong>{org.station_name}</strong><br/>{org.volume.toLocaleString()} pax to {hub.hub_name}</Tooltip>
                    </CircleMarker>
                  </Fragment>
                );
              });
            })()}

            {stationsToRender.map((station) => {
              // NETWORK MODE STYLING
              if (activeTab === 'network') {
                const tph = currentStats.stations[station.id] || 0;
                const isSelected = selectedStation === station.id;
                const isHub = KEY_HUBS.includes(station.id);
                let radius = 3 + (tph / 5);
                if (tph > 45) radius = 14;
                if (tph === 0) radius = 2;
                return (
                  <CircleMarker
                    key={station.id}
                    center={[station.lat, station.lon]}
                    radius={radius}
                    fillColor={getTphColor(tph)}
                    color={isSelected ? "var(--text-h)" : (tph === 0 ? "transparent" : "#fff")}
                    weight={isSelected ? 4 : 2}
                    fillOpacity={tph === 0 ? 0.2 : 0.8}
                    className={tph > 45 ? "station-node severe" : (tph === 0 ? "station-node offline" : "station-node")}
                    eventHandlers={{ click: () => setSelectedStation(station.id) }}
                  >
                    {isHub && tph > 0 && <Tooltip permanent direction="top" className="hub-label" offset={[0, -radius]}>{station.name}</Tooltip>}
                    <Popup><strong>{station.name}</strong><br/>{tph === 0 ? <span style={{ color: '#94a3b8', fontWeight: 'bold' }}>OFFLINE - STATION CLOSED</span> : <span>Frequency: <strong>{tph} trains/hour</strong></span>}</Popup>
                  </CircleMarker>
                );
              }

              // CBD MODE STYLING
              const isSelectedCBDHub = selectedStation === station.id;
              const hasLogos = companyLogos[station.id] && companyLogos[station.id].length > 0;
              const isACBDHub = Object.keys(odFlowData).includes(station.id);
              
              let radius = 4;
              let fillColor = 'var(--text)'; // Default gray for non-relevant stations
              let fillOpacity = 0.3;
              let strokeColor = 'transparent';

              if (isACBDHub && !selectedStation) {
                // Unselected state: emphasize all CBD hubs
                radius = 12;
                fillColor = 'var(--text-h)';
                fillOpacity = 0.9;
                strokeColor = 'var(--bg-color)';
              } else if (isSelectedCBDHub) {
                // Selected state
                radius = 16;
                fillColor = '#3b82f6';
                fillOpacity = 1;
                strokeColor = 'var(--bg-color)';
              }

              return (
                <CircleMarker
                  key={station.id}
                  center={[station.lat, station.lon]}
                  radius={radius}
                  fillColor={fillColor}
                  color={strokeColor}
                  weight={isSelectedCBDHub ? 4 : 1}
                  fillOpacity={fillOpacity}
                  className={isSelectedCBDHub ? 'station-node cbd-hub-node' : 'station-node'}
                  eventHandlers={{ click: () => { if(isACBDHub) setSelectedStation(station.id); } }}
                >
                  {/* Logos always appear on unselected CBD hubs, or on the actively selected hub */}
                  {isACBDHub && (!selectedStation || isSelectedCBDHub) && (hasLogos || isSelectedCBDHub) && (
                     <Tooltip permanent direction="top" className="cbd-hub-label" offset={[0, -radius]}>
                        <span className="cbd-hub-name">{station.name}</span>
                        {hasLogos && (
                          <div className="company-logos-bubble">
                            {companyLogos[station.id].map((company, i) => (
                              <CompanyLogo key={i} src={company.src} name={company.name} />
                            ))}
                          </div>
                        )}
                     </Tooltip>
                  )}

                  <Popup>
                    <strong>{station.name}</strong>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </main>

        {renderSidebar()}
        
        {/* Floating Controls Overlay */}
        <div className="floating-controls">
          
          {/* Controls for Network Tab (Time of Day) */}
          {activeTab === 'network' && (
            <>
              <div className="time-display">
                <div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text)', textTransform: 'uppercase', fontWeight: 600 }}>Time of Day</p>
                  <h2>{displayTime}</h2>
                </div>
                <button className={`action-btn ${isPlayingNetwork ? 'playing' : ''}`} onClick={() => setIsPlayingNetwork(!isPlayingNetwork)}>
                  {isPlayingNetwork ? 'Pause Simulation' : 'Run Simulation'}
                </button>
              </div>
              <input type="range" min="0" max="86399" value={uiTimeSec} onChange={handleTimeSliderChange} className="time-slider" />
              <div className="slider-labels">
                <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
              </div>
              <div className="sim-legend">
                  <div className="legend-item"><span className="legend-dot" style={{ backgroundColor: '#94a3b8' }}></span> Closed</div>
                  <div className="legend-item"><span className="legend-dot" style={{ backgroundColor: '#22c55e' }}></span> Quiet</div>
                  <div className="legend-item"><span className="legend-dot" style={{ backgroundColor: '#eab308' }}></span> Moderate</div>
                  <div className="legend-item"><span className="legend-dot" style={{ backgroundColor: '#f97316' }}></span> Busy</div>
                  <div className="legend-item"><span className="legend-dot" style={{ backgroundColor: '#ef4444', boxShadow: '0 0 5px #ef4444' }}></span> Severe</div>
              </div>
            </>
          )}

          {/* Controls for CBD Tab (Daily Timelapse) */}
          {activeTab === 'cbd' && (() => {
            const hub = selectedStation ? odFlowData[selectedStation] : null;
            const dates = hub ? sortedDates(hub.dates) : [];
            const selectedDate = dateAtIndex(dates, uiDay);
            const sliderMax = Math.max(0, dates.length - 1);
            const fmtShort = (iso: string) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
            const firstLabel = dates[0] ?? '';
            const midLabel = dates[Math.floor(dates.length / 2)] ?? '';
            const lastLabel = dates[dates.length - 1] ?? '';
            return (
              <>
                <div className="time-display" style={{ marginBottom: '12px' }}>
                  <div>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text)', textTransform: 'uppercase', fontWeight: 600 }}>Daily Flow</p>
                    <h2 style={{ fontSize: '1.25rem', color: 'var(--text-h)' }}>
                      {selectedDate ? formatDateLabel(selectedDate) : 'Select a hub'}
                    </h2>
                  </div>
                  <button
                    className={`action-btn ${isPlayingCbd ? 'playing' : ''}`}
                    onClick={() => setIsPlayingCbd(!isPlayingCbd)}
                    disabled={dates.length === 0}
                  >
                    {isPlayingCbd ? 'Pause Timelapse' : `Run ${dates.length}-Day Timelapse`}
                  </button>
                </div>
                <input
                  type="range"
                  min="0"
                  max={sliderMax}
                  value={uiDay}
                  onChange={handleDaySliderChange}
                  className="time-slider"
                  disabled={dates.length === 0}
                />
                <div className="slider-labels dates">
                  <span>{fmtShort(firstLabel)}</span>
                  <span>{fmtShort(midLabel)}</span>
                  <span>{fmtShort(lastLabel)}</span>
                </div>
              </>
            );
          })()}

        </div>
        
      </div>
    </div>
  )
}

export default App