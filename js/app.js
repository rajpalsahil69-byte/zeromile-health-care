/**
 * ZERO-MILE MEDCONNECT — MAIN APPLICATION CONTROLLER (MULTI-HOSPITAL & REAL-TIME COUNTDOWN EDITION)
 * Real-time 1-second countdown, Leaflet Nagpur GPS tracking, automatic arrival confirmation,
 * strict Citizen / Hospital role separation (NO Accept & Prepare in Citizen view), and Smart Hospital Matching.
 */

class MedConnectApp {
  constructor() {
    this.currentView = 'landing';
    this.selectedBloodGroup = 'O+';
    this.charts = {};
    this.ecgAnimationId = null;
    this.currentMatchingData = null;
  }

  init() {
    console.log("Initializing Zero-Mile MedConnect...");

    // Setup Navigation & Portal Switchers
    this.setupNavigation();

    // Setup Modals & Event Listeners
    this.setupModalsAndActions();

    // Setup Store Subscriptions
    this.setupStoreSubscriptions();

    // Setup Live Continuous Telemetry & Canvas ECG
    this.startContinuousTelemetry();

    // Initial Master Render
    this.renderAll();

    // Initialize Map if on ambulance view or prewarm
    setTimeout(() => {
      if (window.nagpurMap) {
        window.nagpurMap.init();
      }
    }, 300);

    // Initialize Analytics
    this.initAnalyticsCharts();
  }

  // --- Navigation & View Switching ---
  setupNavigation() {
    document.addEventListener('click', (e) => {
      const targetBtn = e.target.closest('[data-view-target]');
      if (targetBtn) {
        e.preventDefault();
        const targetView = targetBtn.getAttribute('data-view-target');
        this.switchView(targetView);
      }
    });

    // Sound toggle
    const soundToggleBtn = document.getElementById('soundToggleBtn');
    if (soundToggleBtn) {
      soundToggleBtn.addEventListener('click', () => {
        const isMuted = window.medAudio.toggleMute();
        soundToggleBtn.innerHTML = isMuted ? '🔇 Audio Off' : '🔊 Audio On';
        this.showToast(isMuted ? "Sound muted" : "Emergency audio enabled", "neutral");
      });
    }

    // Reset state button
    const resetBtn = document.getElementById('resetStateBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (confirm("Reset Zero-Mile MedConnect demo to initial state?")) {
          if (window.demoController) window.demoController.stop();
          window.medStore.resetToDefaultState();
          this.showToast("Demo state reset to initial baseline", "success");
          this.switchView('landing');
        }
      });
    }

    // Hospital switcher in EOC header
    const hospSelect = document.getElementById('eocHospitalSwitcher');
    if (hospSelect) {
      hospSelect.addEventListener('change', (e) => {
        const newHospId = e.target.value;
        window.medStore.loginAsHospital(newHospId);
        this.showToast(`Switched to ${window.medStore.getCurrentHospitalData().name} (${newHospId})`, "primary");
      });
    }
  }

  switchView(viewName) {
    this.currentView = viewName;

    // Update active navbar button
    document.querySelectorAll('[data-view-target]').forEach(btn => {
      if (btn.getAttribute('data-view-target') === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Toggle view sections
    document.querySelectorAll('.view-section').forEach(sec => {
      if (sec.id === `view-${viewName}`) {
        sec.style.display = 'block';
        sec.classList.add('animate-fade-in-up');
      } else {
        sec.style.display = 'none';
        sec.classList.remove('animate-fade-in-up');
      }
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Handle view-specific renders
    if (viewName === 'ambulance') {
      setTimeout(() => {
        if (window.nagpurMap) {
          window.nagpurMap.init();
          window.nagpurMap.invalidate();
        }
      }, 150);
    } else if (viewName === 'analytics') {
      setTimeout(() => {
        this.renderAnalyticsCharts();
      }, 150);
    }

    this.renderAll();
  }

  // --- Store Subscriptions ---
  setupStoreSubscriptions() {
    window.medStore.subscribe('SESSION_CHANGED', (session) => {
      this.renderNavSession();
      this.renderCitizenDashboard();
      this.renderHospitalEOC();
    });

    window.medStore.subscribe('EMERGENCY_UPDATED', (emg) => {
      this.renderAmbulanceTracking();
      this.renderHospitalAlertBanner();
      this.renderCitizenDashboard();
      if (window.nagpurMap) window.nagpurMap.updateEmergencyRoute();
    });

    window.medStore.subscribe('HOSPITAL_DATA_UPDATED', (hosp) => {
      this.renderHospitalEOC();
      this.renderHospitalAlertBanner();
    });

    // 1-Second Real-Time Countdown Tick
    window.medStore.subscribe('TICK_SECOND', (emg) => {
      this.updateCountdownClocks(emg);
    });

    window.medStore.subscribe('TELEMETRY_UPDATED', (emg) => {
      if (window.nagpurMap) {
        window.nagpurMap.updateAmbulancePosition(emg.ambulance.currentLat, emg.ambulance.currentLng);
      }
      this.renderJourneyStepper(emg.journeyStep, emg.etaSeconds);
    });

    window.medStore.subscribe('DONOR_REGISTERED', () => {
      this.renderCitizenDashboard();
      this.renderDonorsList();
    });

    window.medStore.subscribe('DONOR_CONTACTED', () => {
      this.renderDonorsList();
    });

    window.medStore.subscribe('BLOOD_REQUEST_CREATED', () => {
      this.renderBloodRequests();
    });
  }

  // --- Master Render Engine ---
  renderAll() {
    this.renderNavSession();
    this.renderHeroStats();
    this.renderCitizenDashboard();
    this.renderAmbulanceTracking();
    this.renderHospitalAlertBanner();
    this.renderHospitalEOC();
    this.renderDonorsList();
    this.renderBloodRequests();
    this.renderBloodBankInventory();
  }

  // 1. Render Navigation Bar based on Session Role (Guest / Citizen / Hospital)
  renderNavSession() {
    const role = window.medStore.getCurrentRole();
    const guestNav = document.getElementById('navRoleGuest');
    const citizenNav = document.getElementById('navRoleCitizen');
    const hospitalNav = document.getElementById('navRoleHospital');
    const userBadge = document.getElementById('navUserBadge');

    if (guestNav) guestNav.style.display = role === 'guest' ? 'flex' : 'none';
    if (citizenNav) citizenNav.style.display = role === 'citizen' ? 'flex' : 'none';
    if (hospitalNav) hospitalNav.style.display = role === 'hospital' ? 'flex' : 'none';

    if (userBadge) {
      if (role === 'citizen') {
        const c = window.medStore.state.session.citizen;
        userBadge.innerHTML = `
          <span class="badge badge-primary" style="font-size:0.75rem;">👤 ${c.name}</span>
          <button class="btn btn-sm btn-ghost" onclick="window.medStore.logout(); window.app.switchView('landing');">Logout</button>
        `;
      } else if (role === 'hospital') {
        const hid = window.medStore.getCurrentHospitalId();
        const hosp = window.medStore.getCurrentHospitalData();
        userBadge.innerHTML = `
          <span class="badge badge-critical" style="font-size:0.75rem;">🏥 ${hosp.code} (${hid})</span>
          <button class="btn btn-sm btn-ghost" onclick="window.medStore.logout(); window.app.switchView('landing');">Logout</button>
        `;
      } else {
        userBadge.innerHTML = `
          <button class="btn btn-sm btn-secondary" onclick="window.app.openModal('citizenLoginModal')">👤 Citizen Login</button>
          <button class="btn btn-sm btn-dark" onclick="window.app.openModal('hospitalLoginModal')">🏥 Hospital Login</button>
        `;
      }
    }

    const hospSelect = document.getElementById('eocHospitalSwitcher');
    if (hospSelect) {
      hospSelect.value = window.medStore.getCurrentHospitalId();
    }
  }

  // 2. Landing Hero Stats
  renderHeroStats() {
    const hosp = window.medStore.getCurrentHospitalData();

    const heroActiveCount = document.getElementById('heroActiveAmbulances');
    if (heroActiveCount) heroActiveCount.innerText = '18';

    const heroResponseTime = document.getElementById('heroAvgResponseTime');
    if (heroResponseTime) heroResponseTime.innerText = '8.4m';

    const heroIcuFree = document.getElementById('heroIcuAvailable');
    if (heroIcuFree && hosp) heroIcuFree.innerText = `${hosp.icuBedsAvailable}`;
  }

  // 3. Real-time Countdown Timer Formatting (MM:SS)
  updateCountdownClocks(emg) {
    if (!emg) return;

    const etaSeconds = emg.etaSeconds || 0;
    const mins = Math.floor(etaSeconds / 60);
    const secs = etaSeconds % 60;
    const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    // Citizen Tracking Screen ETA Clock
    const etaClockEl = document.getElementById('trackingEtaClock');
    if (etaClockEl) {
      if (etaSeconds <= 0) {
        etaClockEl.innerText = "00:00";
        etaClockEl.style.color = "var(--success-600)";
      } else {
        etaClockEl.innerText = formattedClock;
        etaClockEl.style.color = etaSeconds <= 180 ? "var(--warning-600)" : "var(--critical-600)";
      }
    }

    const etaSubEl = document.getElementById('trackingEtaSub');
    if (etaSubEl) {
      etaSubEl.innerText = etaSeconds <= 0 ? "✓ Ambulance Arrived" : "minutes remaining";
    }

    // Citizen Dashboard Active Emergency widget clock
    const citizenDashClock = document.getElementById('citizenDashEtaClock');
    if (citizenDashClock) {
      citizenDashClock.innerText = etaSeconds <= 0 ? "00:00 (ARRIVED)" : formattedClock;
    }

    // Status badges on citizen tracking
    const statusBadge = document.getElementById('citizenAmbStatusBadge');
    const statusText = document.getElementById('trackingAmbStatusText');
    const liveBadge = document.getElementById('citizenAmbLiveBadge');
    const currentAmbLoc = document.getElementById('trackingCurrentAmbLoc');
    const targetHosp = window.medStore.getHospitalById(emg.destinationHospitalId) || NAGPUR_DATA.hospitals[0];

    if (etaSeconds <= 0) {
      if (statusBadge) {
        statusBadge.className = "badge badge-success";
        statusBadge.innerText = "✓ Arrived";
      }
      if (statusText) {
        statusText.innerText = "✓ Arrived at Destination";
        statusText.style.color = "#10b981";
      }
      if (liveBadge) {
        liveBadge.className = "badge badge-success";
        liveBadge.innerText = "✓ ARRIVED";
      }
      if (currentAmbLoc) {
        currentAmbLoc.innerText = `Arrived at ${targetHosp.name}`;
      }
    } else {
      if (statusBadge) {
        statusBadge.className = "badge badge-success";
        statusBadge.innerText = "🟢 En Route";
      }
      if (statusText) {
        statusText.innerText = "🟢 En Route";
        statusText.style.color = "#059669";
      }
      if (liveBadge) {
        liveBadge.className = "badge badge-critical animate-critical-flash";
        liveBadge.innerText = "● LIVE TRACKING";
      }
      if (currentAmbLoc) {
        if (etaSeconds <= 180) {
          currentAmbLoc.innerText = `Approaching ${targetHosp.locality}, Nagpur`;
        } else {
          currentAmbLoc.innerText = `Wardha Road / Civil Lines corridor, Nagpur`;
        }
      }
    }
  }

  // 4. Citizen Tracking Screen (4 Core Sections: Map, Locations, Ambulance Info, Driver Details)
  renderAmbulanceTracking() {
    const emg = window.medStore.getActiveEmergency();
    if (!emg) return;

    const targetHosp = window.medStore.getHospitalById(emg.destinationHospitalId) || NAGPUR_DATA.hospitals[0];

    // 1. Destination Hospital details
    const targetHospName = document.getElementById('trackingTargetHospName');
    if (targetHospName) targetHospName.innerText = targetHosp.name;

    const targetHospLoc = document.getElementById('trackingTargetHospLoc');
    if (targetHospLoc) targetHospLoc.innerText = `${targetHosp.locality}, Nagpur`;

    // 2. Pickup & Current Locations
    const pickupLoc = document.getElementById('trackingPickupLoc');
    if (pickupLoc) pickupLoc.innerText = emg.pickup.name || "Dharampeth, Nagpur";

    // 3. Ambulance Info
    const ambCode = document.getElementById('trackingAmbCode');
    if (ambCode) ambCode.innerText = emg.ambulance.code;

    const ambType = document.getElementById('trackingAmbType');
    if (ambType) ambType.innerText = emg.ambulance.type;

    const ambSpeed = document.getElementById('trackingAmbSpeed');
    if (ambSpeed) ambSpeed.innerText = `${emg.ambulance.currentSpeedKmh || 62} km/h`;

    // 4. Driver details
    const driverName = document.getElementById('trackingDriverName');
    if (driverName) driverName.innerText = emg.ambulance.driver || "Amit Sharma";

    const driverPhone = document.getElementById('trackingDriverPhone');
    if (driverPhone) driverPhone.innerText = emg.ambulance.driverPhone || "+91 98221 44550";

    const driverPhoneBtn = document.getElementById('trackingDriverPhoneBtn');
    if (driverPhoneBtn) {
      driverPhoneBtn.href = `tel:${emg.ambulance.driverPhone || '+919822144550'}`;
    }

    this.updateCountdownClocks(emg);
  }

  // 6-Step Journey Stepper (Optional/fallback for other views if needed)
  renderJourneyStepper(currentStep, etaSeconds) {
    const stepsContainer = document.getElementById('journeyStepperContainer');
    if (!stepsContainer) return;

    const isArrived = etaSeconds === 0 || currentStep >= 6;

    const steps = [
      { num: 1, title: "Request Received", desc: "SOS confirmed from Dharampeth" },
      { num: 2, title: "Ambulance Assigned", desc: "ALS ZM-1024 dispatched" },
      { num: 3, title: "En Route", desc: "Navigating Nagpur Wardha Road corridor" },
      { num: 4, title: "Hospital Alert", desc: etaSeconds <= 900 ? "✓ Advance Alert Sent to Hospital EOC" : "Pending 15-minute threshold" },
      { num: 5, title: "Arriving", desc: etaSeconds <= 180 ? "● Approaching Hospital Emergency Ramp" : "In transit" },
      { num: 6, title: "Arrived", desc: isArrived ? "✓ Patient Admitted at Emergency Bay" : "Waiting for arrival" }
    ];

    stepsContainer.innerHTML = steps.map(s => {
      let stateClass = '';
      let icon = s.num;

      if (isArrived) {
        stateClass = 'completed';
        icon = '✓';
      } else if (s.num < currentStep) {
        stateClass = 'completed';
        icon = '✓';
      } else if (s.num === currentStep) {
        stateClass = 'current';
        icon = '●';
      }

      return `
        <div class="journey-step-item ${stateClass}">
          <div class="step-indicator-circle">${icon}</div>
          <div class="step-content">
            <span class="step-title">${s.title}</span>
            <span class="step-desc">${s.desc}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // 6. Hospital Portal ONLY: 15-Minute Pre-Arrival Alert with [ACCEPT & PREPARE]
  renderHospitalAlertBanner() {
    const bannerContainer = document.getElementById('eocHospitalAlertContainer');
    if (!bannerContainer) return;

    const currentHosp = window.medStore.getCurrentHospitalData();
    const alertData = currentHosp ? currentHosp.activeAlert15m : null;

    if (!alertData || !alertData.isTriggered) {
      bannerContainer.innerHTML = '';
      return;
    }

    const etaMins = Math.floor(alertData.etaSeconds / 60);
    const etaSecs = alertData.etaSeconds % 60;
    const formattedClock = `${String(etaMins).padStart(2, '0')}:${String(etaSecs).padStart(2, '0')}`;

    if (alertData.isAccepted) {
      // Confirmed State in Hospital EOC
      bannerContainer.innerHTML = `
        <div class="alert-15min-banner alert-accepted-banner animate-fade-in-up">
          <div class="alert-grid">
            <div class="alert-eta-box" style="background: rgba(0,0,0,0.25);">
              <div class="alert-eta-label" style="color: #a7f3d0;">STATUS</div>
              <div class="alert-eta-clock" style="font-size: 1.8rem; color: #ffffff;">CONFIRMED</div>
              <div style="font-size: 0.75rem; color: #d1fae5;">ETA: ${formattedClock}</div>
            </div>
            <div class="alert-patient-details">
              <div class="alert-headline" style="color: #ffffff;">
                <span>✓ PREPARATION CONFIRMED — ER TEAM STANDING BY</span>
              </div>
              <div class="alert-patient-meta">
                <span><strong>Patient:</strong> ${alertData.patientName} (${alertData.age}y)</span>
                <span><strong>Severity:</strong> <span class="badge badge-critical">${alertData.severity}</span></span>
                <span><strong>Condition:</strong> ${alertData.condition}</span>
                <span><strong>Ambulance:</strong> ${alertData.ambulanceCode}</span>
              </div>
              <div class="alert-requirements-pill-row">
                <span class="alert-req-pill">✓ ICU Bed Locked</span>
                <span class="alert-req-pill">✓ Trauma Team Ready</span>
                <span class="alert-req-pill">✓ Blood Standby Ready</span>
              </div>
            </div>
            <div class="alert-action-column">
              <span class="badge badge-success" style="font-size: 0.85rem; padding: 8px 16px;">
                ✓ ALLOCATED AT ${alertData.acceptedTimestamp || 'JUST NOW'}
              </span>
              <span style="font-size: 0.7rem; color: #d1fae5; margin-top: 4px;">Zero Admission Delay Guaranteed</span>
            </div>
          </div>
        </div>
      `;
    } else {
      // Urgent Alert with [ACCEPT & PREPARE] in Hospital EOC
      bannerContainer.innerHTML = `
        <div class="alert-15min-banner alert-card-active animate-fade-in-up">
          <div class="alert-grid">
            <div class="alert-eta-box">
              <div class="alert-eta-label">🚨 INCOMING ETA</div>
              <div class="alert-eta-clock">${formattedClock}</div>
              <div style="font-size: 0.75rem; color: #fca5a5;">MINUTES AWAY</div>
            </div>
            <div class="alert-patient-details">
              <div class="alert-headline">
                <span class="live-dot-red"></span>
                <span>🚨 CRITICAL PATIENT INCOMING — 15-MINUTE PRE-ARRIVAL PROTOCOL</span>
              </div>
              <div class="alert-patient-meta">
                <span><strong>Patient:</strong> ${alertData.patientName}</span>
                <span><strong>Age:</strong> ${alertData.age}</span>
                <span><strong>Condition:</strong> ${alertData.condition}</span>
                <span><strong>Severity:</strong> <span class="badge badge-critical animate-critical-flash">${alertData.severity}</span></span>
                <span><strong>Ambulance:</strong> ${alertData.ambulanceCode}</span>
              </div>
              <div class="alert-requirements-pill-row">
                <span class="alert-req-pill">⚠️ ICU Required</span>
                <span class="alert-req-pill">⚠️ Trauma Team Required</span>
                <span class="alert-req-pill">⚠️ Emergency Staff Required</span>
              </div>
            </div>
            <div class="alert-action-column">
              <button id="acceptPrepareAlertBtn" class="btn btn-xl btn-tactile" style="background: #ffffff; color: #991b1b; box-shadow: 0 6px 20px rgba(0,0,0,0.3); font-weight: 800; font-size: 1.1rem;" onclick="window.medStore.acceptAndPrepare15mAlert(); window.medAudio.playSuccessChime(); window.app.showToast('✓ PREPARATION CONFIRMED: Hospital Resources Locked!', 'success');">
                ACCEPT & PREPARE
              </button>
              <span style="font-size: 0.7rem; color: #fecaca; margin-top: 4px;">Locks ICU bed & notifies surgical team</span>
            </div>
          </div>
        </div>
      `;
    }
  }

  // 7. Citizen Dashboard View
  renderCitizenDashboard() {
    const citizen = window.medStore.state.session.citizen;
    const emg = window.medStore.getActiveEmergency();

    const citizenNameEl = document.getElementById('citizenDashName');
    if (citizenNameEl) citizenNameEl.innerText = citizen.name;

    const citizenLocEl = document.getElementById('citizenDashLocality');
    if (citizenLocEl) citizenLocEl.innerText = citizen.locality || "Dharampeth, Nagpur";

    const citizenBloodEl = document.getElementById('citizenDashBlood');
    if (citizenBloodEl) citizenBloodEl.innerText = citizen.bloodGroup || "B+";

    const donorBadge = document.getElementById('citizenDonorStatusBadge');
    if (donorBadge) {
      if (citizen.isRegisteredDonor) {
        donorBadge.className = "badge badge-success";
        donorBadge.innerText = "✓ Registered Blood Donor";
      } else {
        donorBadge.className = "badge badge-neutral";
        donorBadge.innerText = "● Standard Citizen";
      }
    }

    const activeEmgCard = document.getElementById('citizenActiveEmgCard');
    if (activeEmgCard) {
      if (emg && emg.journeyStep < 6 && emg.etaSeconds > 0) {
        const etaMins = Math.floor(emg.etaSeconds / 60);
        const etaSecs = emg.etaSeconds % 60;
        const clock = `${String(etaMins).padStart(2, '0')}:${String(etaSecs).padStart(2, '0')}`;

        activeEmgCard.innerHTML = `
          <div class="card card-critical animate-fade-in-up" style="padding: var(--space-5);">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="live-dot-red"></span>
                <strong style="color: var(--critical-700); font-size: 1rem;">ACTIVE EMERGENCY IN PROGRESS</strong>
              </div>
              <span class="badge badge-critical">${emg.patient.severity}</span>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 16px; align-items: center;">
              <div>
                <div style="font-size: 0.85rem; color: #0f172a;"><strong>Patient:</strong> ${emg.patient.name} (${emg.patient.condition})</div>
                <div style="font-size: 0.8rem; color: #64748b;">Assigned: ${emg.ambulance.code} • Target: ${emg.hospital.name}</div>
              </div>
              <div>
                <div style="font-size: 0.75rem; color: #64748b; text-transform: uppercase;">Estimated Arrival</div>
                <div class="font-mono" id="citizenDashEtaClock" style="font-size: 1.6rem; font-weight: 800; color: #dc2626;">${clock}</div>
              </div>
              <button class="btn btn-sm btn-critical" data-view-target="ambulance">
                📍 Track Live Route $\rightarrow$
              </button>
            </div>
          </div>
        `;
      } else {
        activeEmgCard.innerHTML = `
          <div class="card" style="padding: var(--space-4); background: #f8fafc; border-style: dashed; text-align: center;">
            <p style="font-size: 0.85rem; color: #64748b; margin: 0;">No active emergency in progress. Click "Request Ambulance" to start condition matching.</p>
          </div>
        `;
      }
    }
  }

  // 8. Condition-Based Smart Hospital Recommendation Screen
  showHospitalRecommendations(conditionName, severity, locality) {
    const evaluation = window.medStore.evaluateHospitalsForCondition(conditionName, severity, locality);
    this.currentMatchingData = { conditionName, severity, locality, evaluation };

    const condTitle = document.getElementById('matchPatientCondition');
    if (condTitle) condTitle.innerText = `${conditionName} (${severity})`;

    const condReqList = document.getElementById('matchRequiredResourcesList');
    if (condReqList) {
      condReqList.innerHTML = evaluation.condition.requiredResources.map(r => `
        <span class="alert-req-pill" style="background: rgba(37,99,235,0.1); color: #1d4ed8; border-color: #93c5fd;">
          ✓ ${r}
        </span>
      `).join('');
    }

    const cardsContainer = document.getElementById('hospitalRecommendationsGrid');
    if (cardsContainer) {
      cardsContainer.innerHTML = evaluation.hospitals.map((h, idx) => {
        const isTop = idx === 0 && h.isRecommended;
        const matchBadgeColor = h.matchScore >= 85 ? 'badge-success' : (h.matchScore >= 65 ? 'badge-urgent' : 'badge-critical');

        return `
          <div class="card ${isTop ? 'card-elevated' : ''}" style="padding: var(--space-6); border: ${isTop ? '2px solid #2563eb' : '1px solid #e2e8f0'}; position: relative; margin-bottom: var(--space-4);">
            ${isTop ? `
              <div style="position: absolute; top: -12px; right: 24px; background: #2563eb; color: #fff; font-size: 0.75rem; font-weight: 800; padding: 3px 12px; border-radius: 9999px; text-transform: uppercase;">
                ★ Top Recommendation
              </div>
            ` : ''}
            <div style="display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px;">
              <div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <h3 style="font-size: 1.25rem; color: var(--navy-900); margin: 0;">${h.name}</h3>
                  <span class="badge badge-neutral" style="font-size: 0.7rem;">${h.code}</span>
                </div>
                <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">📍 ${h.locality}, Nagpur</p>
              </div>
              <div style="text-align: right;">
                <span class="badge ${matchBadgeColor}" style="font-size: 1.1rem; padding: 6px 14px; font-weight: 800;">
                  ${h.matchScore}% Match
                </span>
                <div style="font-size: 0.8rem; font-weight: 700; color: #2563eb; margin-top: 4px;">
                  Ambulance ETA: ${h.etaMinutes} min
                </div>
              </div>
            </div>

            <!-- Resource Evaluation Breakdown -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: #f8fafc; padding: 12px; border-radius: 12px; margin-bottom: 16px; font-size: 0.8rem;">
              <div>
                <span style="color: #64748b; display: block; font-size: 0.7rem;">ICU Beds</span>
                <strong style="color: ${h.icuStatus === 'green' ? '#16a34a' : (h.icuStatus === 'amber' ? '#d97706' : '#dc2626')};">
                  ${h.icuStatus === 'green' ? '🟢' : (h.icuStatus === 'amber' ? '🟠' : '🔴')} ${h.icuAvailable} available
                </strong>
              </div>
              <div>
                <span style="color: #64748b; display: block; font-size: 0.7rem;">Trauma Unit</span>
                <strong style="color: ${h.traumaStatus === 'green' ? '#16a34a' : '#dc2626'};">
                  ${h.traumaStatus === 'green' ? '🟢' : '🔴'} ${h.traumaAvailable}
                </strong>
              </div>
              <div>
                <span style="color: #64748b; display: block; font-size: 0.7rem;">Ventilator</span>
                <strong style="color: ${h.ventilatorStatus === 'green' ? '#16a34a' : (h.ventilatorStatus === 'amber' ? '#d97706' : '#dc2626')};">
                  ${h.ventilatorStatus === 'green' ? '🟢' : (h.ventilatorStatus === 'amber' ? '🟠' : '🔴')} ${h.ventilatorAvailable}
                </strong>
              </div>
              <div>
                <span style="color: #64748b; display: block; font-size: 0.7rem;">Emergency Team</span>
                <strong style="color: ${h.emergencyTeamStatus === 'green' ? '#16a34a' : '#d97706'};">
                  ${h.emergencyTeamStatus === 'green' ? '🟢' : '🟠'} ${h.emergencyTeamAvailable}
                </strong>
              </div>
            </div>

            ${h.reasons.length > 0 ? `
              <div style="font-size: 0.75rem; color: #dc2626; margin-bottom: 12px;">
                ⚠️ Note: ${h.reasons.join(', ')}
              </div>
            ` : ''}

            <!-- CTA Action -->
            <div style="display: flex; align-items: center; justify-content: flex-end;">
              ${h.isRecommended ? `
                <button class="btn btn-primary btn-tactile" onclick="window.app.selectRecommendedHospital('${h.hospitalId}')">
                  ✓ SELECT THIS HOSPITAL
                </button>
              ` : `
                <div style="display: flex; align-items: center; gap: 10px;">
                  <span style="font-size: 0.8rem; color: #dc2626; font-weight: 700;">NOT RECOMMENDED (Missing Critical Resources)</span>
                  <button class="btn btn-secondary btn-sm" onclick="window.app.selectRecommendedHospital('${h.hospitalId}')">
                    Select Anyway
                  </button>
                </div>
              `}
            </div>
          </div>
        `;
      }).join('');
    }

    this.switchView('hospital-match');
  }

  selectRecommendedHospital(hospitalId) {
    const patientName = (this.currentMatchingData && this.currentMatchingData.patientName) || window.medStore.state.session.citizen.name || "Rajesh Kumar";
    const condition = (this.currentMatchingData && this.currentMatchingData.conditionName) || "Accident / Trauma";
    const severity = (this.currentMatchingData && this.currentMatchingData.severity) || "CRITICAL";
    const locality = (this.currentMatchingData && this.currentMatchingData.locality) || "Dharampeth, Nagpur";

    window.medStore.bookAmbulanceWithHospital(hospitalId, {
      patientName,
      condition,
      severity,
      locality,
      age: 45
    });

    const hosp = window.medStore.getHospitalById(hospitalId);
    this.showToast(`✓ Ambulance ZM-1024 Dispatched to ${hosp.name}!`, "success");
    if (window.medAudio) window.medAudio.playEmergencyAlert();

    this.switchView('ambulance');
  }

  // 9. Hospital Command Center (EOC - Multi-Hospital)
  renderHospitalEOC() {
    const hosp = window.medStore.getCurrentHospitalData();
    if (!hosp) return;

    const titleEl = document.getElementById('eocHospitalTitle');
    if (titleEl) titleEl.innerText = hosp.name;

    const codeEl = document.getElementById('eocHospitalCodeBadge');
    if (codeEl) codeEl.innerText = `ID: ${hosp.code} • ${hosp.locality}, Nagpur`;

    const eocIncoming = document.getElementById('eocIncomingVal');
    if (eocIncoming) eocIncoming.innerText = hosp.incomingPatientsCount;

    const eocCritical = document.getElementById('eocCriticalVal');
    if (eocCritical) eocCritical.innerText = hosp.activeAlert15m && !hosp.activeAlert15m.isAccepted ? '1' : '0';

    const eocIcu = document.getElementById('eocIcuVal');
    if (eocIcu) eocIcu.innerText = hosp.icuBedsAvailable;

    const eocVent = document.getElementById('eocVentVal');
    if (eocVent) eocVent.innerText = hosp.ventilatorsAvailable;

    const eocBlood = document.getElementById('eocBloodVal');
    if (eocBlood) eocBlood.innerText = `${hosp.bloodReservePercentage}%`;

    // Resource Progress Bars
    const icuFill = document.getElementById('icuBarFill');
    const icuLabel = document.getElementById('icuAvailableLabel');
    if (icuFill && icuLabel) {
      const pct = Math.round((hosp.icuBedsAvailable / hosp.icuBedsTotal) * 100);
      icuFill.style.width = `${pct}%`;
      icuFill.style.backgroundColor = pct < 25 ? 'var(--critical-500)' : 'var(--success-500)';
      icuLabel.innerText = `${hosp.icuBedsAvailable} available (${hosp.icuBedsTotal} total)`;
    }

    const ventFill = document.getElementById('ventBarFill');
    const ventLabel = document.getElementById('ventAvailableLabel');
    if (ventFill && ventLabel) {
      const pct = Math.round((hosp.ventilatorsAvailable / hosp.ventilatorsTotal) * 100);
      ventFill.style.width = `${pct}%`;
      ventFill.style.backgroundColor = pct < 25 ? 'var(--critical-500)' : 'var(--primary-500)';
      ventLabel.innerText = `${hosp.ventilatorsAvailable} available (${hosp.ventilatorsTotal} total)`;
    }

    const traumaFill = document.getElementById('traumaBarFill');
    const traumaLabel = document.getElementById('traumaAvailableLabel');
    if (traumaFill && traumaLabel) {
      const pct = Math.round((hosp.traumaUnitsAvailable / hosp.traumaUnitsTotal) * 100);
      traumaFill.style.width = `${pct}%`;
      traumaFill.style.backgroundColor = hosp.traumaUnitsAvailable === 0 ? 'var(--critical-500)' : 'var(--warning-500)';
      traumaLabel.innerText = `${hosp.traumaUnitsAvailable} available (${hosp.traumaUnitsTotal} total)`;
    }

    // ICU Slot Matrix
    const icuSlotsContainer = document.getElementById('icuSlotsGrid');
    if (icuSlotsContainer) {
      icuSlotsContainer.innerHTML = '';
      for (let i = 0; i < hosp.icuBedsTotal; i++) {
        const slot = document.createElement('div');
        slot.className = 'resource-slot';
        if (i < hosp.icuBedsAvailable) {
          slot.classList.add('available');
          slot.title = `ICU Bed #${i + 1}: Available`;
        } else if (i === hosp.icuBedsAvailable && hosp.activeAlert15m) {
          slot.classList.add('reserved');
          slot.title = `ICU Bed #${i + 1}: Reserved (${hosp.activeAlert15m.patientName})`;
        } else {
          slot.classList.add('occupied');
          slot.title = `ICU Bed #${i + 1}: Occupied`;
        }
        icuSlotsContainer.appendChild(slot);
      }
    }

    // Hospital Inbound Queue
    const queueContainer = document.getElementById('hospitalInboundQueue');
    if (queueContainer) {
      if (hosp.inboundQueue.length === 0) {
        queueContainer.innerHTML = `<p style="font-size:0.85rem; color:#64748b; padding:16px; text-align:center;">No active incoming ambulances for ${hosp.name}.</p>`;
      } else {
        queueContainer.innerHTML = hosp.inboundQueue.map(p => {
          const isCritical = p.severity === 'CRITICAL';
          const badgeClass = isCritical ? 'badge-critical' : (p.severity === 'URGENT' ? 'badge-urgent' : 'badge-neutral');
          const mins = Math.floor((p.etaSeconds || 0) / 60);
          const secs = (p.etaSeconds || 0) % 60;
          const etaFormatted = p.etaSeconds === 0 ? "ARRIVED" : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

          return `
            <div class="patient-inbound-card ${isCritical && !p.accepted ? 'critical-state' : ''}">
              <div class="patient-info-main">
                <div class="patient-avatar-badge">${p.patientName.charAt(0)}</div>
                <div>
                  <div class="patient-meta-name">
                    ${p.patientName} (${p.age}y)
                    <span class="badge ${badgeClass}" style="margin-left: 6px;">${p.severity}</span>
                  </div>
                  <div class="patient-meta-details">
                    <strong>Complaint:</strong> ${p.condition} • <strong>Ambulance:</strong> ${p.ambulanceCode}
                  </div>
                  <div style="font-size: 0.75rem; color: #2563eb; font-weight: 600; margin-top: 3px;">
                    ${p.bedStatus}
                  </div>
                </div>
              </div>
              <div style="text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                <div style="font-size: 0.7rem; color: #64748b; font-weight: 700; text-transform: uppercase;">ETA</div>
                <div class="font-mono" style="font-size: 1.4rem; font-weight: 800; color: ${p.etaSeconds === 0 ? '#10b981' : (isCritical ? 'var(--critical-600)' : 'var(--navy-900)')};">
                  ${etaFormatted}
                </div>
                ${isCritical && !p.accepted ? `
                  <button class="btn btn-sm btn-critical btn-tactile" onclick="window.medStore.acceptAndPrepare15mAlert(); window.medAudio.playSuccessChime();">
                    Accept Alert
                  </button>
                ` : `
                  <span class="badge badge-success">✓ Ready</span>
                `}
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  // 10. Blood Connect Rendering
  renderDonorsList() {
    const donorsContainer = document.getElementById('donorsListGrid');
    if (!donorsContainer) return;

    const allDonors = [...window.medStore.state.registeredDonors, ...NAGPUR_DATA.donors];
    const filtered = allDonors.filter(d => d.bloodGroup === this.selectedBloodGroup || this.selectedBloodGroup === 'ALL');

    const matchingCountEl = document.getElementById('matchingDonorsCount');
    if (matchingCountEl) matchingCountEl.innerText = `${filtered.length} Matching Donors Found in Nagpur`;

    donorsContainer.innerHTML = filtered.map(d => {
      const isContacted = window.medStore.state.contactedDonors[d.id];

      return `
        <div class="donor-card animate-fade-in-up">
          <div>
            <div class="donor-header-row">
              <div style="display: flex; align-items: center; gap: 12px;">
                <div class="donor-blood-badge">${d.bloodGroup}</div>
                <div class="donor-meta">
                  <span class="donor-name">${d.name} ${d.verified ? '✓' : ''}</span>
                  <span class="donor-locality">📍 ${d.locality} (~${d.distanceKm} km away)</span>
                </div>
              </div>
              <span class="badge badge-success">● ${d.status}</span>
            </div>
            <div class="donor-stats-row">
              <span><strong>Last:</strong> ${d.lastDonated}</span>
              <span><strong>Donations:</strong> ${d.donationsCount}</span>
              <span><strong>Avg Response:</strong> ${d.responseTimeAvg}</span>
            </div>
          </div>
          <div style="margin-top: 12px;">
            ${isContacted ? `
              <button class="btn btn-sm btn-success" style="width: 100%;" disabled>
                ✓ Request Dispatched
              </button>
            ` : `
              <button class="btn btn-sm btn-critical btn-tactile" style="width: 100%;" onclick="window.app.openContactDonorModal('${d.id}')">
                CONTACT DONOR
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  renderBloodRequests() {
    const requestsContainer = document.getElementById('activeBloodRequestsList');
    if (!requestsContainer) return;

    const reqs = window.medStore.getBloodRequests();
    requestsContainer.innerHTML = reqs.map(r => `
      <div style="padding: 12px 16px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="font-weight: 800; font-size: 1.1rem; color: #dc2626; background: #fee2e2; padding: 4px 10px; border-radius: 8px;">${r.bloodGroup}</span>
          <div>
            <div style="font-weight: 700; color: #0f172a; font-size: 0.9rem;">${r.patientName} (${r.unitsRequired} Units)</div>
            <div style="font-size: 0.75rem; color: #64748b;">${r.hospital} • ${r.requestedAt}</div>
          </div>
        </div>
        <span class="badge ${r.urgency === 'CRITICAL' ? 'badge-critical' : 'badge-urgent'}">${r.urgency}</span>
      </div>
    `).join('');
  }

  renderBloodBankInventory() {
    const inventoryContainer = document.getElementById('bloodBankInventoryBody');
    if (!inventoryContainer) return;

    const banks = NAGPUR_DATA.bloodBanks;
    inventoryContainer.innerHTML = banks.map(b => `
      <tr>
        <td><strong>${b.name}</strong><br><span style="font-size: 0.75rem; color: #64748b;">${b.locality}</span></td>
        <td><span class="badge badge-success">${b.stock['O+']} Units</span></td>
        <td><span class="badge badge-primary">${b.stock['B+']} Units</span></td>
        <td><span class="badge badge-neutral">${b.stock['A+']} Units</span></td>
        <td><span class="badge badge-neutral">${b.stock['AB+']} Units</span></td>
        <td><span class="badge badge-critical">${b.stock['O-']} Units</span></td>
        <td>
          <button class="btn btn-sm btn-secondary" onclick="window.app.showToast('Connecting to ${b.name} Dispatch: ${b.contact}', 'primary')">
            Direct Dispatch
          </button>
        </td>
      </tr>
    `).join('');
  }

  // --- Modals and Form Handlers ---
  setupModalsAndActions() {
    document.querySelectorAll('.blood-type-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.blood-type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedBloodGroup = btn.getAttribute('data-blood-type');
        this.renderDonorsList();
      });
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.closeAllModals();
        }
      });
    });

    // Citizen Login Form
    const citizenLoginForm = document.getElementById('citizenLoginForm');
    if (citizenLoginForm) {
      citizenLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('loginCitizenName').value || "Rajesh Kumar";
        const phone = document.getElementById('loginCitizenPhone').value || "+91 98221 44550";
        window.medStore.loginAsCitizen({ name, phone });
        this.closeAllModals();
        this.showToast(`👤 Welcome back, ${name}!`, "success");
        this.switchView('citizen');
      });
    }

    // Citizen Register Form
    const citizenRegisterForm = document.getElementById('citizenRegisterForm');
    if (citizenRegisterForm) {
      citizenRegisterForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('regCitizenName').value;
        const phone = document.getElementById('regCitizenPhone').value;
        const bloodGroup = document.getElementById('regCitizenBlood').value;
        const locality = document.getElementById('regCitizenLocality').value;
        window.medStore.loginAsCitizen({ name, phone, bloodGroup, locality });
        this.closeAllModals();
        this.showToast(`👤 Citizen Account created for ${name}!`, "success");
        this.switchView('citizen');
      });
    }

    // Hospital Login Form
    const hospitalLoginForm = document.getElementById('hospitalLoginForm');
    if (hospitalLoginForm) {
      hospitalLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const hospId = document.getElementById('loginHospitalId').value;
        const success = window.medStore.loginAsHospital(hospId);
        if (success) {
          this.closeAllModals();
          const hosp = window.medStore.getCurrentHospitalData();
          this.showToast(`🏥 Logged into ${hosp.name} (${hospId}) Command Center`, "success");
          this.switchView('hospital');
        } else {
          this.showToast("Invalid Hospital ID", "critical");
        }
      });
    }

    // Condition-Based Ambulance Request Form (Step 1)
    const requestAmbulanceForm = document.getElementById('requestAmbulanceForm');
    if (requestAmbulanceForm) {
      requestAmbulanceForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const patientName = document.getElementById('reqAmbPatientName').value || "Rajesh Kumar";
        const age = document.getElementById('reqAmbAge').value || 45;
        const condition = document.getElementById('reqAmbCondition').value;
        const severity = document.getElementById('reqAmbSeverity').value;
        const locality = document.getElementById('reqAmbLocality').value;

        this.closeAllModals();
        this.currentMatchingData = { patientName, age, conditionName: condition, severity, locality };
        this.showHospitalRecommendations(condition, severity, locality);
      });
    }

    // Donor Registration Form
    const donorRegForm = document.getElementById('donorRegistrationForm');
    if (donorRegForm) {
      donorRegForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('donorRegName').value || window.medStore.state.session.citizen.name;
        const bloodGroup = document.getElementById('donorRegBlood').value;
        const locality = document.getElementById('donorRegLocality').value;
        const previousDonations = document.getElementById('donorRegCount').value;

        window.medStore.registerCitizenDonor({ name, bloodGroup, locality, previousDonations });
        this.closeAllModals();
        this.showToast(`🩸 Thank you, ${name}! You are registered as an active blood donor in Nagpur.`, "success");
        if (window.medAudio) window.medAudio.playSuccessChime();
      });
    }

    // Contact Donor Form
    const contactDonorForm = document.getElementById('contactDonorForm');
    if (contactDonorForm) {
      contactDonorForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const donorId = document.getElementById('contactDonorId').value;
        window.medStore.contactDonor(donorId);
        this.closeAllModals();
        this.showToast("✓ SMS & WhatsApp Emergency Alert Dispatched to Donor!", "success");
        if (window.medAudio) window.medAudio.playSuccessChime();
      });
    }

    // Green Corridor Smart Signal Preemption
    const greenCorridorBtn = document.getElementById('triggerGreenCorridorBtn');
    if (greenCorridorBtn) {
      greenCorridorBtn.addEventListener('click', () => {
        const emg = window.medStore.getActiveEmergency();
        if (emg) {
          emg.etaSeconds = Math.max(10, emg.etaSeconds - 120);
          emg.ambulance.currentSpeedKmh = 78;
          window.medStore.notify('TELEMETRY_UPDATED', emg);
          if (window.medAudio) window.medAudio.playSuccessChime();
          this.showToast("🚦 Nagpur Smart Traffic Grid: Green Corridor Activated! 6 Junctions Cleared (-2 Mins)", "success");
          greenCorridorBtn.innerText = "✓ GREEN CORRIDOR ENGAGED (78 KM/H)";
          greenCorridorBtn.style.background = "#d1fae5";
          greenCorridorBtn.style.color = "#065f46";
        }
      });
    }

    // Demo HUD Controls
    const demoPlayPauseBtn = document.getElementById('demoPlayPauseBtn');
    if (demoPlayPauseBtn) {
      demoPlayPauseBtn.addEventListener('click', () => {
        if (!window.demoController.isRunning) {
          window.demoController.start();
        } else if (window.demoController.isPaused) {
          window.demoController.resume();
        } else {
          window.demoController.pause();
        }
      });
    }

    const demoNextBtn = document.getElementById('demoNextBtn');
    if (demoNextBtn) {
      demoNextBtn.addEventListener('click', () => {
        window.demoController.nextStep();
      });
    }

    const demoPrevBtn = document.getElementById('demoPrevBtn');
    if (demoPrevBtn) {
      demoPrevBtn.addEventListener('click', () => {
        window.demoController.prevStep();
      });
    }

    const demoSpeedToggle = document.getElementById('demoSpeedToggle');
    if (demoSpeedToggle) {
      demoSpeedToggle.addEventListener('change', (e) => {
        window.demoController.setSpeed(parseFloat(e.target.value) || 1);
      });
    }

    const startDemoTopBtn = document.getElementById('startDemoTopBtn');
    if (startDemoTopBtn) {
      startDemoTopBtn.addEventListener('click', () => {
        window.demoController.start();
      });
    }
  }

  openRequestAmbulanceStep1() {
    this.openModal('requestAmbulanceModal');
  }

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('open');
    }
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
  }

  openContactDonorModal(donorId) {
    const allDonors = [...window.medStore.state.registeredDonors, ...NAGPUR_DATA.donors];
    const donor = allDonors.find(d => d.id === donorId);
    if (!donor) return;

    document.getElementById('contactDonorId').value = donor.id;
    document.getElementById('contactDonorNameModal').innerText = donor.name;
    document.getElementById('contactDonorBloodModal').innerText = donor.bloodGroup;
    document.getElementById('contactDonorLocalityModal').innerText = `${donor.locality} (~${donor.distanceKm} km away)`;
    this.openModal('contactDonorModal');
  }

  // --- Toast Notification Engine ---
  showToast(message, type = 'neutral', durationMs = 4000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type} toast-enter`;

    const icon = type === 'critical' ? '🚨' : (type === 'success' ? '✓' : 'ℹ️');
    toast.innerHTML = `
      <span style="font-size: 1.25rem;">${icon}</span>
      <div style="flex: 1; font-size: 0.85rem; line-height: 1.4;">${message}</div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.remove('toast-enter');
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 300);
    }, durationMs);
  }

  // --- Continuous Telemetry & Canvas ECG ---
  startContinuousTelemetry() {
    this.initEcgCanvas();

    setInterval(() => {
      const emg = window.medStore.getActiveEmergency();
      if (!emg) return;

      const hrJitter = Math.floor(Math.random() * 5) - 2;
      emg.patient.vitals.heartRate = Math.max(95, Math.min(130, 114 + hrJitter));

      const vitalHr = document.getElementById('vitalHr');
      if (vitalHr) vitalHr.innerText = emg.patient.vitals.heartRate;
    }, 2000);
  }

  initEcgCanvas() {
    const canvas = document.getElementById('ecgLiveCanvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let x = 0;
    let y = 30;
    const width = canvas.width;
    const height = canvas.height;

    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(15, 27, 46, 0.08)';

    const drawEcg = () => {
      ctx.fillRect(x, 0, 10, height);

      ctx.beginPath();
      ctx.moveTo(x, y);

      x += 2;
      if (x > width) x = 0;

      const phase = x % 60;
      if (phase === 20) {
        y = 25;
      } else if (phase === 25) {
        y = 35;
      } else if (phase === 28) {
        y = 5;
      } else if (phase === 32) {
        y = 48;
      } else if (phase === 40) {
        y = 22;
      } else {
        y = 30;
      }

      ctx.lineTo(x, y);
      ctx.stroke();

      this.ecgAnimationId = requestAnimationFrame(drawEcg);
    };

    drawEcg();
  }

  // --- Analytics Charts ---
  initAnalyticsCharts() {
    if (typeof Chart === 'undefined') return;
    this.renderAnalyticsCharts();
  }

  renderAnalyticsCharts() {
    if (typeof Chart === 'undefined') return;

    const ctxSev = document.getElementById('severityChart');
    if (ctxSev && !this.charts.severity) {
      this.charts.severity = new Chart(ctxSev, {
        type: 'doughnut',
        data: {
          labels: ['Critical (Level 1)', 'Urgent (Level 2)', 'Moderate / Stable'],
          datasets: [{
            data: [38, 42, 20],
            backgroundColor: ['#dc2626', '#f59e0b', '#2563eb'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          cutout: '68%'
        }
      });
    }

    const ctxZones = document.getElementById('zoneResponseChart');
    if (ctxZones && !this.charts.zones) {
      this.charts.zones = new Chart(ctxZones, {
        type: 'bar',
        data: {
          labels: ['Civil Lines', 'Wardha Road', 'Sitabuldi', 'Dhantoli', 'Sadar', 'Khamla'],
          datasets: [
            {
              label: 'Zero-Mile MedConnect (mins)',
              data: [6.2, 7.8, 8.1, 7.4, 9.2, 8.5],
              backgroundColor: '#2563eb',
              borderRadius: 6
            },
            {
              label: 'Conventional Nagpur Avg (mins)',
              data: [22.4, 26.5, 24.0, 21.8, 28.2, 25.0],
              backgroundColor: '#cbd5e1',
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          scales: { y: { beginAtZero: true, title: { display: true, text: 'Response Time (Minutes)' } } }
        }
      });
    }

    const ctxBlood = document.getElementById('bloodSupplyChart');
    if (ctxBlood && !this.charts.blood) {
      this.charts.blood = new Chart(ctxBlood, {
        type: 'bar',
        data: {
          labels: ['O+', 'B+', 'A+', 'AB+', 'O-', 'B-', 'A-', 'AB-'],
          datasets: [
            {
              label: 'Available Units in Bank',
              data: [145, 162, 111, 66, 30, 29, 20, 16],
              backgroundColor: '#10b981',
              borderRadius: 4
            },
            {
              label: 'Active Emergency Demand',
              data: [42, 58, 28, 14, 18, 12, 8, 6],
              backgroundColor: '#ef4444',
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } },
          scales: { y: { beginAtZero: true } }
        }
      });
    }
  }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new MedConnectApp();
  window.app.init();
});
