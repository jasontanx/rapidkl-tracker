# Klang Valley Transit Frequency Dashboard

A high-fidelity, data-driven visualization of the Klang Valley LRT network (Kelana Jaya, Ampang, and Sri Petaling lines). This dashboard reveals the physical capacity and bottlenecks of the city's transit infrastructure based on official GTFS schedule data.

[Live Demo Placeholder]

## 🚀 Key Features

- **Train Frequency Heatmap:** Stations dynamically swell and glow based on their scheduled **Trains Per Hour (TPH)**.
- **Moving Train Convoy:** Watch 1,360+ scheduled train runs zip across the map in real-time simulation, accurately following the true geographic curves of the tracks.
- **Station Intelligence:** Click any station to view its 24-hour frequency profile and inter-line interchanges.
- **Day/Night Transition:** The dashboard automatically transitions into a high-contrast Dark Mode at 7:00 PM.
- **Data-Driven Bottlenecks:** Instantly identify where lines merge (like Chan Sow Lin) and where "Short Turn" services create high-frequency zones in the urban core.
- **Deep Linking:** Share specific moments in time or specific stations via shareable URL parameters (e.g., `?time=1815&station=KJ10`).

## 📊 How it Works

This project is powered by official **GTFS Static** data provided by Prasarana Malaysia Berhad via [data.gov.my](https://data.gov.my).

The "Traffic" visualization is an undeniable mathematical calculation of **Scheduled Throughput**. 
- **Green:** Quiet service (0-10 TPH)
- **Yellow:** Moderate frequency (10-25 TPH)
- **Orange:** High frequency (25-45 TPH)
- **Red:** Extreme bottleneck zones (45+ TPH)

*Note: This simulation reflects the planned schedule. Because live telemetry for rail is not publicly broadcasted in Malaysia, this dashboard represents the utopian baseline of the network's capacity.*

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Mapping:** Leaflet, React-Leaflet
- **Graphics:** HTML5 Canvas (60fps train animation), SVG (UI overlays)
- **Data:** Python (Pandas) used for pre-processing GTFS Protobuf and CSV files into optimized JSON.

## 📦 Installation & Setup

1. **Clone the repo:**
   ```bash
   git clone https://github.com/your-username/kv-transit-tracker.git
   cd kv-transit-tracker/kj-tracker
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

## 🤝 Contribution

Contributions are welcome! Whether it's adding the MRT Putrajaya line, improving mobile responsiveness, or adding more historical incident data, feel free to open a PR.

---
**Data Source:** [Open Data Malaysia - Prasarana GTFS](https://data.gov.my/data-catalogue/gtfs_static_prasarana)
