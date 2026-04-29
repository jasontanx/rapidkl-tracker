function getBezierPoints(start, end, numPoints = 50) {
    const [lat1, lon1] = start;
    const [lat2, lon2] = end;
    const midLat = (lat1 + lat2) / 2;
    const midLon = (lon1 + lon2) / 2;
    const dLat = lat2 - lat1;
    const dLon = lon2 - lon1;
    const perpLat = -dLon;
    const perpLon = dLat;
    const controlLat = midLat + perpLat * 0.2;
    const controlLon = midLon + perpLon * 0.2;
    const points = [];
    for (let i = 0; i <= numPoints; i++) {
        const t = i / numPoints;
        const lat = (1-t)*(1-t)*lat1 + 2*(1-t)*t*controlLat + t*t*lat2;
        const lon = (1-t)*(1-t)*lon1 + 2*(1-t)*t*controlLon + t*t*lon2;
        points.push([lat, lon]);
    }
    return points;
}
console.log(getBezierPoints([0,0], [10,10], 5));
