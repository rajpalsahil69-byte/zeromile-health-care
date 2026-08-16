/**
 * ZERO-MILE MEDCONNECT — LEAFLET LIVE EMERGENCY MAP (NAGPUR, MAHARASHTRA)
 * Professional vector & raster mapping with real-time route interpolation,
 * custom SVG emergency markers (Pickup, Ambulance, Hospital), and responsive auto-centering.
 */

class NagpurEmergencyMap {
  constructor(containerId = 'nagpurEmergencyMap') {
    this.containerId = containerId;
    this.map = null;
    this.ambulanceMarker = null;
    this.pickupMarker = null;
    this.hospitalMarker = null;
    this.routePolyline = null;
    this.routeGlowPolyline = null;
    this.hospitalMarkersLayer = null;
    this.isInitialized = false;
  }

  init() {
    const mapEl = document.getElementById(this.containerId);
    if (!mapEl) return;

    // Center on Nagpur, Maharashtra (Zero Mile Monument corridor)
    const nagpurCenter = [21.1458, 79.0882];

    if (typeof L === 'undefined') {
      console.error("Leaflet library not loaded yet.");
      return;
    }

    if (this.map) {
      this.map.invalidateSize();
      this.updateEmergencyRoute();
      return;
    }

    this.map = L.map(this.containerId, {
      center: nagpurCenter,
      zoom: 13,
      zoomControl: false,
      attributionControl: false
    });

    // Clean modern OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      subdomains: ['a', 'b', 'c']
    }).addTo(this.map);

    // Zoom control in top right
    L.control.zoom({ position: 'topright' }).addTo(this.map);

    this.hospitalMarkersLayer = L.layerGroup().addTo(this.map);

    this.renderOtherHospitals();
    this.updateEmergencyRoute();
    this.isInitialized = true;

    // Ensure proper rendering without tile gaps
    setTimeout(() => {
      if (this.map) this.map.invalidateSize();
    }, 200);
  }

  createCustomIcon(htmlContent, className = '', iconSize = [40, 40]) {
    return L.divIcon({
      html: htmlContent,
      className: `custom-map-icon ${className}`,
      iconSize: iconSize,
      iconAnchor: [iconSize[0] / 2, iconSize[1] / 2],
      popupAnchor: [0, -iconSize[1] / 2]
    });
  }

  renderOtherHospitals() {
    if (!this.map || !window.NAGPUR_DATA) return;
    this.hospitalMarkersLayer.clearLayers();

    const emg = window.medStore.getActiveEmergency();
    const targetHospId = emg.destinationHospitalId || 'NCEH001';

    NAGPUR_DATA.hospitals.forEach(hosp => {
      if (hosp.id === targetHospId) return; // Target hospital has a specialized beacon

      const iconHtml = `
        <div style="background:#ffffff; border:2px solid #3b82f6; border-radius:50%; width:28px; height:28px; display:flex; align-items:center; justify-content:center; box-shadow:0 3px 8px rgba(0,0,0,0.25);">
          <span style="font-size:13px;">🏥</span>
        </div>
      `;
      const icon = this.createCustomIcon(iconHtml, '', [28, 28]);
      const marker = L.marker([hosp.lat, hosp.lng], { icon: icon }).addTo(this.hospitalMarkersLayer);
      
      marker.bindPopup(`
        <div style="font-family:'Plus Jakarta Sans',sans-serif; padding:4px;">
          <h4 style="margin:0 0 2px 0; font-size:12px; color:#0f172a; font-weight:700;">${hosp.name}</h4>
          <p style="margin:0 0 2px 0; font-size:10px; color:#475569;">📍 ${hosp.locality}, Nagpur</p>
          <div style="font-size:10px; font-weight:600; color:#16a34a;">ICU Beds Free: ${hosp.icuBedsAvailable}</div>
        </div>
      `);
    });
  }

  updateEmergencyRoute() {
    if (!this.map) return;

    const emg = window.medStore.getActiveEmergency();
    const waypoints = NAGPUR_DATA.demoRouteWaypoints;
    const latLngs = waypoints.map(wp => [wp.lat, wp.lng]);

    // Destination Hospital coordinates (selected hospital)
    const targetHosp = window.medStore.getHospitalById(emg.destinationHospitalId) || NAGPUR_DATA.hospitals[0];
    const destinationLatLng = [targetHosp.lat, targetHosp.lng];
    latLngs[latLngs.length - 1] = destinationLatLng;

    // 1. Pickup Location Marker (Dharampeth, Nagpur)
    if (!this.pickupMarker) {
      const pickupHtml = `
        <div style="position:relative; width:42px; height:42px;">
          <div style="position:absolute; width:100%; height:100%; border-radius:50%; background:rgba(37,99,235,0.3); animation:emergencyStrobe 2s infinite;"></div>
          <div style="position:absolute; top:4px; left:4px; width:34px; height:34px; border-radius:50%; background:#2563eb; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:16px; font-weight:bold; box-shadow:0 3px 10px rgba(0,0,0,0.3); border:2px solid #ffffff;">
            📍
          </div>
          <div style="position:absolute; bottom:-16px; left:50%; transform:translateX(-50%); background:#1e293b; color:#ffffff; font-size:9px; font-weight:700; padding:1px 6px; border-radius:4px; white-space:nowrap; box-shadow:0 2px 6px rgba(0,0,0,0.3);">
            Pickup (Dharampeth)
          </div>
        </div>
      `;
      this.pickupMarker = L.marker([emg.pickup.lat, emg.pickup.lng], {
        icon: this.createCustomIcon(pickupHtml, '', [42, 42]),
        zIndexOffset: 500
      }).addTo(this.map);
    } else {
      this.pickupMarker.setLatLng([emg.pickup.lat, emg.pickup.lng]);
    }
    this.pickupMarker.bindPopup(`<strong>📍 Pickup Location:</strong><br>${emg.pickup.name}, Nagpur<br>Patient: ${emg.patient.name} (${emg.patient.condition})`);

    // 2. Destination Hospital Marker (Selected Hospital)
    if (!this.hospitalMarker) {
      const hospitalHtml = `
        <div style="position:relative; width:48px; height:48px;">
          <div style="position:absolute; width:100%; height:100%; border-radius:50%; background:rgba(16,185,129,0.35); animation:emergencyStrobe 1.6s infinite;"></div>
          <div style="position:absolute; top:4px; left:4px; width:40px; height:40px; border-radius:50%; background:#059669; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:20px; font-weight:bold; box-shadow:0 4px 14px rgba(5,150,105,0.45); border:2px solid #ffffff;">
            🏥
          </div>
          <div style="position:absolute; bottom:-16px; left:50%; transform:translateX(-50%); background:#064e3b; color:#ffffff; font-size:9px; font-weight:700; padding:1px 6px; border-radius:4px; white-space:nowrap; box-shadow:0 2px 6px rgba(0,0,0,0.3);">
            Destination: ${targetHosp.code}
          </div>
        </div>
      `;
      this.hospitalMarker = L.marker(destinationLatLng, {
        icon: this.createCustomIcon(hospitalHtml, '', [48, 48]),
        zIndexOffset: 600
      }).addTo(this.map);
    } else {
      this.hospitalMarker.setLatLng(destinationLatLng);
    }
    this.hospitalMarker.bindPopup(`<strong>🏥 Destination Hospital:</strong><br>${targetHosp.name}<br>📍 ${targetHosp.locality}, Nagpur<br>ICU & Emergency Bay Standing By`);

    // 3. Planned Route Polyline (Pickup -> Ambulance -> Hospital)
    if (this.routeGlowPolyline) this.map.removeLayer(this.routeGlowPolyline);
    if (this.routePolyline) this.map.removeLayer(this.routePolyline);

    // Glowing background path
    this.routeGlowPolyline = L.polyline(latLngs, {
      color: '#93c5fd',
      weight: 9,
      opacity: 0.5,
      lineCap: 'round'
    }).addTo(this.map);

    // Dynamic dashed active path
    this.routePolyline = L.polyline(latLngs, {
      color: '#2563eb',
      weight: 5,
      opacity: 0.9,
      dashArray: '8, 8',
      lineCap: 'round'
    }).addTo(this.map);

    // 4. Moving Ambulance Marker (ZM-1024)
    if (!this.ambulanceMarker) {
      const ambulanceHtml = `
        <div id="ambulanceLiveIcon" style="position:relative; width:48px; height:48px; transition:all 0.3s ease;">
          <div style="position:absolute; width:100%; height:100%; border-radius:50%; background:rgba(220,38,38,0.4); animation:emergencyStrobe 0.8s infinite;"></div>
          <div style="position:absolute; top:4px; left:4px; width:40px; height:40px; border-radius:50%; background:#dc2626; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:20px; font-weight:800; border:2px solid #ffffff; box-shadow:0 4px 16px rgba(220,38,38,0.55);">
            🚑
          </div>
          <div style="position:absolute; bottom:-16px; left:50%; transform:translateX(-50%); background:#0f172a; color:#38bdf8; font-family:'JetBrains Mono',monospace; font-size:9px; font-weight:bold; padding:1px 6px; border-radius:4px; border:1px solid rgba(255,255,255,0.25); white-space:nowrap;">
            ZM-1024 (ALS)
          </div>
        </div>
      `;
      const initialPos = [emg.ambulance.currentLat, emg.ambulance.currentLng];
      this.ambulanceMarker = L.marker(initialPos, {
        icon: this.createCustomIcon(ambulanceHtml, 'ambulance-marker', [48, 48]),
        zIndexOffset: 1000
      }).addTo(this.map);
    } else {
      this.ambulanceMarker.setLatLng([emg.ambulance.currentLat, emg.ambulance.currentLng]);
    }
    this.ambulanceMarker.bindPopup(`<strong>🚑 Ambulance ZM-1024 (ALS)</strong><br>Driver: ${emg.ambulance.driver}<br>Paramedic: ${emg.ambulance.paramedic}<br>Speed: ${emg.ambulance.currentSpeedKmh} km/h`);

    // Auto-fit route bounds with comfortable padding
    this.map.fitBounds(this.routePolyline.getBounds(), { padding: [60, 60] });
  }

  updateAmbulancePosition(lat, lng) {
    if (!this.ambulanceMarker || !this.map) return;
    this.ambulanceMarker.setLatLng([lat, lng]);
  }

  focusAmbulance() {
    if (this.ambulanceMarker && this.map) {
      this.map.panTo(this.ambulanceMarker.getLatLng(), { animate: true, duration: 0.5 });
    }
  }

  fitFullRoute() {
    if (this.routePolyline && this.map) {
      this.map.fitBounds(this.routePolyline.getBounds(), { padding: [60, 60], animate: true });
    }
  }

  invalidate() {
    if (this.map) {
      this.map.invalidateSize();
      this.fitFullRoute();
    }
  }
}

// Global map instance
window.nagpurMap = new NagpurEmergencyMap();
