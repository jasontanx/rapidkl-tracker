import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import trainSchedules from './all_trains.json';
import shapeData from './all_shapes.json';
import stationsData from './all_stations.json';

export default function TrainCanvas({ timeRef, activeLiveAlert }: { timeRef: React.MutableRefObject<number>, activeLiveAlert: any }) {
    const map = useMap();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = L.DomUtil.create('canvas', 'leaflet-zoom-animated') as HTMLCanvasElement;
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '1000';
        map.getPanes().overlayPane.appendChild(canvas);
        canvasRef.current = canvas;

        const updateCanvasSize = () => {
            const size = map.getSize();
            canvas.width = size.x;
            canvas.height = size.y;
            const topLeft = map.containerPointToLayerPoint([0, 0]);
            L.DomUtil.setPosition(canvas, topLeft);
        };

        map.on('move', updateCanvasSize);
        map.on('resize', updateCanvasSize);
        updateCanvasSize();

        let frameId: number;
        const shapes = shapeData as unknown as Record<string, [number, number][]>;

        // Colors for each line
        const lineColors: Record<string, {fill: string, glow: string}> = {
            'KJ': { fill: '#D50032', glow: '#fca5a5' },
            'AG': { fill: '#e57200', glow: '#fdba74' },
            'PH': { fill: '#76232f', glow: '#fca5a5' }
        };

        const draw = () => {
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            // Use slight opacity clear for a subtle motion blur/trail effect
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            const topLeft = map.containerPointToLayerPoint([0, 0]);
            L.DomUtil.setPosition(canvas, topLeft);

            const timeSec = timeRef.current;

            // Find block point if alert is active
            let blockedLat = 0;
            let blockedLon = 0;
            if (activeLiveAlert) {
                const st = (stationsData as any[]).find(s => s.id === activeLiveAlert.station_id);
                if (st) {
                    blockedLat = st.lat;
                    blockedLon = st.lon;
                }
            }

            trainSchedules.forEach((train: any) => {
                if (!['KJ', 'AG', 'PH'].includes(train.route)) return;
                
                if (timeSec >= train.start && timeSec <= train.end) {
                    let progress = (timeSec - train.start) / (train.end - train.start);
                    
                    const pathKey = `shp_${train.route}_${train.dir}`;
                    const path = shapes[pathKey];
                    
                    if (!path || path.length === 0) return;

                    // REALITY INJECTION LOGIC: Train Bunching (Only applies to KJ line for these specific alerts)
                    let isDelayed = false;
                    if (activeLiveAlert && blockedLat !== 0 && train.route === 'KJ') {
                        const fIdx = progress * (path.length - 1);
                        const cLat = path[Math.floor(fIdx)][0];
                        const cLon = path[Math.floor(fIdx)][1];

                        const distToBlock = Math.hypot(cLat - blockedLat, cLon - blockedLon);
                        
                        if (distToBlock < 0.05) {
                            let blockIdx = 0;
                            let minDist = Infinity;
                            path.forEach((p, idx) => {
                                const d = Math.hypot(p[0] - blockedLat, p[1] - blockedLon);
                                if (d < minDist) { minDist = d; blockIdx = idx; }
                            });

                            const expectedIdx = progress * path.length;
                            
                            if (expectedIdx > blockIdx - 5) {
                                const maxProgress = Math.max(0, (blockIdx - 2 - (Math.random() * 3)) / path.length);
                                progress = Math.min(progress, maxProgress);
                                isDelayed = true;
                            }
                        }
                    }

                    // Linear Interpolation between track points for buttery smooth motion
                    const floatIndex = progress * (path.length - 1);
                    const index1 = Math.floor(floatIndex);
                    const index2 = Math.min(index1 + 1, path.length - 1);
                    const fraction = floatIndex - index1;

                    const lat = path[index1][0] + (path[index2][0] - path[index1][0]) * fraction;
                    const lon = path[index1][1] + (path[index2][1] - path[index1][1]) * fraction;

                    const pt = map.latLngToLayerPoint([lat, lon]);
                    const cx = pt.x - topLeft.x;
                    const cy = pt.y - topLeft.y;

                    ctx.beginPath();
                    ctx.arc(cx, cy, 3, 0, Math.PI * 2); // Make the train dots slightly smaller (3px) so they don't block the huge station heatmap markers
                    
                    const colorSet = lineColors[train.route] || { fill: '#fff', glow: '#fff' };
                    
                    ctx.fillStyle = isDelayed ? '#ef4444' : colorSet.fill;
                    ctx.fill();

                    ctx.shadowBlur = 8;
                    ctx.shadowColor = isDelayed ? '#f87171' : colorSet.glow;
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }
            });

            frameId = requestAnimationFrame(draw);
        };

        draw();

        return () => {
            cancelAnimationFrame(frameId);
            map.off('move', updateCanvasSize);
            map.off('resize', updateCanvasSize);
            L.DomUtil.remove(canvas);
        };
    }, [map, timeRef, activeLiveAlert]);

    return null;
}
