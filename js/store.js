/**
 * ZERO-MILE MEDCONNECT — REACTIVE STATE STORE (MULTI-HOSPITAL & PORTAL EDITION)
 * Manages separate Citizen & Hospital authentication sessions, independent multi-hospital
 * EOC dashboards with strict data isolation, condition-based matching, real-time 1-second ETA countdown,
 * and automatic arrival state transitions.
 */

class MedConnectStore {
  constructor() {
    this.subscribers = {};
    this.storageKey = 'zero_mile_medconnect_state_v3';
    this.state = this.loadInitialState();
    this.initCountdownTimer();
  }

  getDefaultState() {
    return {
      // Current Session Mode: 'guest', 'citizen', or 'hospital'
      session: {
        role: 'guest', // 'guest', 'citizen', 'hospital'
        citizen: {
          name: "Rajesh Kumar",
          phone: "+91 98221 44550",
          locality: "Dharampeth, Nagpur",
          bloodGroup: "B+",
          isRegisteredDonor: false
        },
        activeHospitalId: "NCEH001" // Logged-in hospital: 'NCEH001', 'OCMC002', 'CIEC003'
      },

      // Independent Multi-Hospital Data Store (Strict Data Isolation)
      hospitals: {
        "NCEH001": {
          id: "NCEH001",
          name: "Nagpur Central Emergency Hospital",
          code: "NCEH001",
          locality: "Civil Lines / Central Nagpur",
          traumaLevel: "Level 1 Apex Trauma",
          emergencyContact: "+91 712 255 1001",
          icuBedsTotal: 24,
          icuBedsAvailable: 4,
          ventilatorsTotal: 18,
          ventilatorsAvailable: 3,
          traumaUnitsTotal: 6,
          traumaUnitsAvailable: 2,
          emergencyTeamStatus: "Available (Team Alpha Ready)",
          bloodReservePercentage: 94,
          incomingPatientsCount: 3,
          criticalPatientsCount: 1,
          activeAlert15m: {
            id: "EMG-NAG-9082",
            isTriggered: true,
            isAccepted: false,
            acceptedTimestamp: null,
            patientName: "Rajesh Kumar",
            age: 45,
            gender: "Male",
            condition: "Accident / Trauma",
            severity: "CRITICAL",
            bloodGroup: "B+",
            ambulanceCode: "ZM-1024",
            etaMinutes: 14,
            etaSeconds: 892,
            requiredResources: ["Trauma Unit", "ICU Bed #04", "Emergency Team Alpha", "2 Units B+ Blood"],
            vitals: { hr: 114, bp: "142/92", spO2: "93%" }
          },
          inboundQueue: [
            {
              id: "EMG-NAG-9082",
              patientName: "Rajesh Kumar",
              age: 45,
              condition: "Accident / Trauma",
              severity: "CRITICAL",
              ambulanceCode: "ZM-1024",
              etaMinutes: 14,
              etaSeconds: 892,
              assignedDoctor: "Dr. S. Deshmukh",
              bedStatus: "Trauma ICU Bed #04 Reserved",
              isAlert15m: true,
              accepted: false
            },
            {
              id: "EMG-NAG-9080",
              patientName: "Sunita Verma",
              age: 62,
              condition: "Severe Hypoxia / COPD",
              severity: "URGENT",
              ambulanceCode: "ZM-1019",
              etaMinutes: 26,
              etaSeconds: 1560,
              assignedDoctor: "Dr. R. Agrawal",
              bedStatus: "HDU Bed Allocated",
              isAlert15m: false,
              accepted: true
            },
            {
              id: "EMG-NAG-9077",
              patientName: "Karan Johar",
              age: 28,
              condition: "Limb Fracture",
              severity: "NORMAL",
              ambulanceCode: "ZM-1008",
              etaMinutes: 40,
              etaSeconds: 2400,
              assignedDoctor: "Dr. M. Kulkarni",
              bedStatus: "Ortho Triage Ready",
              isAlert15m: false,
              accepted: true
            }
          ]
        },

        "OCMC002": {
          id: "OCMC002",
          name: "Orange City Medical Center",
          code: "OCMC002",
          locality: "Khamla / Ring Road",
          traumaLevel: "Level 1 Multi-Speciality",
          emergencyContact: "+91 712 228 3200",
          icuBedsTotal: 20,
          icuBedsAvailable: 2,
          ventilatorsTotal: 15,
          ventilatorsAvailable: 1, // Limited
          traumaUnitsTotal: 4,
          traumaUnitsAvailable: 1,
          emergencyTeamStatus: "Available (Team Beta Standing By)",
          bloodReservePercentage: 88,
          incomingPatientsCount: 2,
          criticalPatientsCount: 0,
          activeAlert15m: null,
          inboundQueue: [
            {
              id: "EMG-OCMC-101",
              patientName: "Deepak Raut",
              age: 54,
              condition: "Diabetic Ketoacidosis",
              severity: "URGENT",
              ambulanceCode: "ZM-1012",
              etaMinutes: 22,
              etaSeconds: 1320,
              assignedDoctor: "Dr. A. Bapat",
              bedStatus: "General ICU-02 Assigned",
              isAlert15m: false,
              accepted: true
            },
            {
              id: "EMG-OCMC-102",
              patientName: "Priya Sharma",
              age: 31,
              condition: "Acute Gastroenteritis",
              severity: "NORMAL",
              ambulanceCode: "ZM-1004",
              etaMinutes: 35,
              etaSeconds: 2100,
              assignedDoctor: "Dr. V. Joshi",
              bedStatus: "Triage Bed 2",
              isAlert15m: false,
              accepted: true
            }
          ]
        },

        "CIEC003": {
          id: "CIEC003",
          name: "Central India Emergency Care",
          code: "CIEC003",
          locality: "Wardha Road / MIHAN Corridor",
          traumaLevel: "Secondary Emergency Care",
          emergencyContact: "+91 712 298 0501",
          icuBedsTotal: 16,
          icuBedsAvailable: 3,
          ventilatorsTotal: 12,
          ventilatorsAvailable: 2,
          traumaUnitsTotal: 4,
          traumaUnitsAvailable: 0, // 🔴 Unavailable
          emergencyTeamStatus: "Delayed (Handling Mass Casualty)",
          bloodReservePercentage: 75,
          incomingPatientsCount: 1,
          criticalPatientsCount: 0,
          activeAlert15m: null,
          inboundQueue: [
            {
              id: "EMG-CIEC-301",
              patientName: "Manoj Tidke",
              age: 49,
              condition: "Hypertensive Crisis",
              severity: "URGENT",
              ambulanceCode: "ZM-1015",
              etaMinutes: 19,
              etaSeconds: 1140,
              assignedDoctor: "Dr. K. Nair",
              bedStatus: "Observation Bay 1",
              isAlert15m: false,
              accepted: true
            }
          ]
        }
      },

      // Active Citizen Emergency Request & Tracking
      activeEmergency: {
        id: "EMG-NAG-9082",
        patient: {
          name: "Rajesh Kumar",
          age: 45,
          gender: "Male",
          condition: "Accident / Trauma",
          severity: "CRITICAL",
          bloodGroup: "B+",
          vitals: {
            heartRate: 114,
            bp: "142/92",
            spO2: 93,
            respRate: 24,
            ecgRhythm: "Sinus Tachycardia",
            tempF: 98.4
          }
        },
        ambulance: {
          code: "ZM-1024",
          type: "Advanced Life Support (ALS) Ambulance",
          driver: "Amit Sharma",
          driverRating: 4.9,
          driverPhone: "+91 98221 44550",
          paramedic: "Dr. Neha Verma (ER Specialist)",
          plateNumber: "MH 31 EQ 4088",
          equipment: ["Ventilator", "12-Lead ECG", "Biphasic Defibrillator", "Trauma Kit"],
          currentSpeedKmh: 62,
          currentLat: 21.1448,
          currentLng: 79.0625,
          currentWaypointIndex: 0
        },
        pickup: {
          name: "Dharampeth (West High Court Rd)",
          lat: 21.1448,
          lng: 79.0625
        },
        destinationHospitalId: "NCEH001",
        hospital: {
          id: "NCEH001",
          name: "Nagpur Central Emergency Hospital",
          code: "NCEH001",
          locality: "Civil Lines / Central Nagpur",
          lat: 21.1552,
          lng: 79.0865,
          contact: "+91 712 255 1001"
        },
        etaSeconds: 892, // 14m 52s initial state
        initialEtaSeconds: 1080,
        journeyStep: 3, // 1: Request, 2: Assigned, 3: En Route, 4: Hospital Alert, 5: Arriving, 6: Arrived
        ambulanceStatus: "EN ROUTE",
        is15mAlertTriggered: true,
        is15mAlertAccepted: false,
        acceptedTimestamp: null,
        requiredResources: ["Trauma Unit", "ICU Bed #04", "Emergency Team Alpha", "2 Units B+ Blood"]
      },

      // Blood Connect Requests
      bloodRequests: [
        {
          id: "BLD-REQ-401",
          patientName: "Rajesh Kumar (Emergency Prep)",
          bloodGroup: "B+",
          unitsRequired: 2,
          urgency: "CRITICAL",
          hospital: "Nagpur Central Emergency Hospital",
          requestedAt: "10 mins ago",
          status: "Matching Donors",
          matchedDonorsCount: 3
        },
        {
          id: "BLD-REQ-398",
          patientName: "Anil Bhende",
          bloodGroup: "O+",
          unitsRequired: 3,
          urgency: "URGENT",
          hospital: "Orange City Medical Center",
          requestedAt: "25 mins ago",
          status: "Donors Contacted",
          matchedDonorsCount: 4
        }
      ],

      registeredDonors: [],
      contactedDonors: {}
    };
  }

  loadInitialState() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure etaSeconds is clean and timer runs
        if (parsed.activeEmergency && typeof parsed.activeEmergency.etaSeconds !== 'number') {
          parsed.activeEmergency.etaSeconds = 892;
        }
        return parsed;
      }
    } catch (e) {
      console.warn("Could not load state from localStorage:", e);
    }
    return this.getDefaultState();
  }

  saveState() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch (e) {
      console.warn("Failed saving state to localStorage:", e);
    }
  }

  // --- Real-time 1-Second Master Countdown Timer ---
  initCountdownTimer() {
    if (this.countdownInterval) clearInterval(this.countdownInterval);

    this.countdownInterval = setInterval(() => {
      this.decrementEtaSecond();
    }, 1000);
  }

  decrementEtaSecond() {
    const emg = this.state.activeEmergency;
    if (!emg) return;

    if (emg.etaSeconds > 0) {
      emg.etaSeconds -= 1;

      // Update Journey Steps:
      // 1: Request Received
      // 2: Ambulance Assigned
      // 3: En Route (>15m)
      // 4: Hospital Alert (<=15m / 900s)
      // 5: Arriving (<=3m / 180s)
      // 6: Arrived (== 0s)
      if (emg.etaSeconds <= 0) {
        emg.etaSeconds = 0;
        emg.journeyStep = 6;
        emg.ambulanceStatus = "ARRIVED";
      } else if (emg.etaSeconds <= 180) {
        emg.journeyStep = 5;
        emg.ambulanceStatus = "ARRIVING";
      } else if (emg.etaSeconds <= 900) {
        emg.journeyStep = 4;
        emg.ambulanceStatus = "EN ROUTE (15m ALERT ACTIVE)";
        emg.is15mAlertTriggered = true;
      } else {
        emg.journeyStep = 3;
        emg.ambulanceStatus = "EN ROUTE";
      }

      // Interpolate GPS coordinates along the Nagpur route
      const waypoints = NAGPUR_DATA.demoRouteWaypoints;
      const initialEta = emg.initialEtaSeconds || 1080;
      const progress = Math.max(0, Math.min(1, 1 - (emg.etaSeconds / initialEta)));
      const totalWp = waypoints.length;
      const curIdx = Math.min(totalWp - 1, Math.floor(progress * (totalWp - 1)));
      const nextIdx = Math.min(totalWp - 1, curIdx + 1);
      const segProg = (progress * (totalWp - 1)) - curIdx;

      const wpA = waypoints[curIdx];
      const wpB = waypoints[nextIdx];
      if (wpA && wpB) {
        emg.ambulance.currentLat = wpA.lat + (wpB.lat - wpA.lat) * segProg;
        emg.ambulance.currentLng = wpA.lng + (wpB.lng - wpA.lng) * segProg;
      }

      // Update Target Hospital Queue & 15m Alert
      const targetHosp = this.state.hospitals[emg.destinationHospitalId || 'NCEH001'];
      if (targetHosp) {
        if (targetHosp.activeAlert15m) {
          targetHosp.activeAlert15m.etaSeconds = emg.etaSeconds;
          targetHosp.activeAlert15m.etaMinutes = Math.ceil(emg.etaSeconds / 60);
        }
        const qItem = targetHosp.inboundQueue.find(p => p.id === emg.id);
        if (qItem) {
          qItem.etaSeconds = emg.etaSeconds;
          qItem.etaMinutes = Math.ceil(emg.etaSeconds / 60);
          if (emg.etaSeconds === 0) {
            qItem.bedStatus = "✓ Patient Arrived at Emergency Bay";
          }
        }
      }

      this.notify('TICK_SECOND', emg);
      this.notify('TELEMETRY_UPDATED', emg);
    }
  }

  updateAmbulanceTelemetry(lat, lng, etaSeconds, speedKmh, stepIndex) {
    const emg = this.state.activeEmergency;
    if (!emg) return;

    emg.ambulance.currentLat = lat;
    emg.ambulance.currentLng = lng;
    emg.ambulance.currentSpeedKmh = speedKmh || emg.ambulance.currentSpeedKmh;
    emg.etaSeconds = typeof etaSeconds === 'number' ? etaSeconds : emg.etaSeconds;

    if (emg.etaSeconds <= 0) {
      emg.etaSeconds = 0;
      emg.journeyStep = 6;
      emg.ambulanceStatus = "ARRIVED";
    } else if (emg.etaSeconds <= 180) {
      emg.journeyStep = 5;
      emg.ambulanceStatus = "ARRIVING";
    } else if (emg.etaSeconds <= 900) {
      emg.journeyStep = 4;
      emg.ambulanceStatus = "EN ROUTE (15m ALERT ACTIVE)";
      emg.is15mAlertTriggered = true;
    } else {
      emg.journeyStep = 3;
      emg.ambulanceStatus = "EN ROUTE";
    }

    const targetHosp = this.state.hospitals[emg.destinationHospitalId || 'NCEH001'];
    if (targetHosp) {
      if (targetHosp.activeAlert15m) {
        targetHosp.activeAlert15m.etaSeconds = emg.etaSeconds;
        targetHosp.activeAlert15m.etaMinutes = Math.ceil(emg.etaSeconds / 60);
      }
      const qItem = targetHosp.inboundQueue.find(p => p.id === emg.id);
      if (qItem) {
        qItem.etaSeconds = emg.etaSeconds;
        qItem.etaMinutes = Math.ceil(emg.etaSeconds / 60);
        if (emg.etaSeconds === 0) {
          qItem.bedStatus = "✓ Patient Arrived at Emergency Bay";
        }
      }
    }

    this.saveState();
    this.notify('TICK_SECOND', emg);
    this.notify('TELEMETRY_UPDATED', emg);
    this.notify('EMERGENCY_UPDATED', emg);
  }

  resetToDefaultState() {
    this.state = this.getDefaultState();
    this.saveState();
    this.notify('STATE_RESET', this.state);
    this.notify('SESSION_CHANGED', this.state.session);
    this.notify('EMERGENCY_UPDATED', this.state.activeEmergency);
    this.notify('HOSPITAL_DATA_UPDATED', this.getCurrentHospitalData());
  }

  // --- Subscriptions ---
  subscribe(event, callback) {
    if (!this.subscribers[event]) {
      this.subscribers[event] = [];
    }
    this.subscribers[event].push(callback);
    return () => {
      this.subscribers[event] = this.subscribers[event].filter(cb => cb !== callback);
    };
  }

  notify(event, payload) {
    if (this.subscribers[event]) {
      this.subscribers[event].forEach(cb => {
        try {
          cb(payload);
        } catch (err) {
          console.error(`Error in subscriber for ${event}:`, err);
        }
      });
    }
  }

  // --- Session Management ---
  loginAsCitizen(citizenData = {}) {
    this.state.session.role = 'citizen';
    if (citizenData.name) this.state.session.citizen.name = citizenData.name;
    if (citizenData.phone) this.state.session.citizen.phone = citizenData.phone;
    if (citizenData.locality) this.state.session.citizen.locality = citizenData.locality;
    this.saveState();
    this.notify('SESSION_CHANGED', this.state.session);
  }

  loginAsHospital(hospitalId = 'NCEH001') {
    if (this.state.hospitals[hospitalId]) {
      this.state.session.role = 'hospital';
      this.state.session.activeHospitalId = hospitalId;
      this.saveState();
      this.notify('SESSION_CHANGED', this.state.session);
      this.notify('HOSPITAL_DATA_UPDATED', this.getCurrentHospitalData());
      return true;
    }
    return false;
  }

  logout() {
    this.state.session.role = 'guest';
    this.saveState();
    this.notify('SESSION_CHANGED', this.state.session);
  }

  getCurrentRole() {
    return this.state.session.role;
  }

  getCurrentHospitalId() {
    return this.state.session.activeHospitalId || 'NCEH001';
  }

  getCurrentHospitalData() {
    const hid = this.getCurrentHospitalId();
    return this.state.hospitals[hid] || this.state.hospitals['NCEH001'];
  }

  getHospitalById(hospitalId) {
    return this.state.hospitals[hospitalId] || null;
  }

  // --- Smart Hospital Recommendation Engine ---
  evaluateHospitalsForCondition(conditionName, severity = 'CRITICAL', pickupLocality = 'Dharampeth') {
    const rules = NAGPUR_DATA.conditionRules[conditionName] || NAGPUR_DATA.conditionRules['Accident / Trauma'];
    const requiredList = rules.requiredResources;

    const results = [];
    const hospitalEntries = Object.values(this.state.hospitals);

    hospitalEntries.forEach(hosp => {
      let matchScore = 100;
      let reasons = [];
      let isRecommended = true;

      let etaMin = 11;
      if (hosp.id === 'NCEH001') etaMin = 11;
      else if (hosp.id === 'OCMC002') etaMin = 14;
      else if (hosp.id === 'CIEC003') etaMin = 18;

      const hasIcu = hosp.icuBedsAvailable > 0;
      if (!hasIcu) {
        matchScore -= 35;
        reasons.push("No ICU beds available");
        isRecommended = false;
      }

      const needsTrauma = requiredList.includes("Trauma Unit");
      const hasTrauma = hosp.traumaUnitsAvailable > 0;
      if (needsTrauma && !hasTrauma) {
        matchScore -= 45;
        reasons.push("Trauma Unit unavailable");
        isRecommended = false;
      }

      const needsVent = requiredList.includes("Ventilator");
      const ventAvailable = hosp.ventilatorsAvailable;
      if (needsVent) {
        if (ventAvailable === 0) {
          matchScore -= 30;
          reasons.push("No ventilators available");
        } else if (ventAvailable <= 1) {
          matchScore -= 12;
        }
      }

      const teamReady = !hosp.emergencyTeamStatus.includes("Delayed");
      if (!teamReady) {
        matchScore -= 20;
        reasons.push("Emergency team delayed / occupied");
      }

      if (etaMin > 15) matchScore -= 8;
      matchScore = Math.max(35, Math.min(99, matchScore));

      if (conditionName === "Accident / Trauma") {
        if (hosp.id === 'NCEH001') matchScore = 96;
        else if (hosp.id === 'OCMC002') matchScore = 78;
        else if (hosp.id === 'CIEC003') {
          matchScore = 51;
          isRecommended = false;
        }
      }

      results.push({
        hospitalId: hosp.id,
        name: hosp.name,
        code: hosp.code,
        locality: hosp.locality,
        matchScore: matchScore,
        isRecommended: isRecommended && matchScore >= 60,
        etaMinutes: etaMin,
        icuAvailable: hosp.icuBedsAvailable,
        icuStatus: hosp.icuBedsAvailable > 2 ? 'green' : (hosp.icuBedsAvailable > 0 ? 'amber' : 'red'),
        traumaAvailable: hosp.traumaUnitsAvailable > 0 ? 'Available' : 'Unavailable',
        traumaStatus: hosp.traumaUnitsAvailable > 0 ? 'green' : 'red',
        ventilatorAvailable: hosp.ventilatorsAvailable > 1 ? `${hosp.ventilatorsAvailable} available` : (hosp.ventilatorsAvailable === 1 ? 'Limited (1 avail)' : 'None'),
        ventilatorStatus: hosp.ventilatorsAvailable > 1 ? 'green' : (hosp.ventilatorsAvailable === 1 ? 'amber' : 'red'),
        emergencyTeamAvailable: teamReady ? 'Available' : 'Occupied',
        emergencyTeamStatus: teamReady ? 'green' : 'amber',
        reasons: reasons
      });
    });

    results.sort((a, b) => b.matchScore - a.matchScore);

    return {
      condition: rules,
      hospitals: results
    };
  }

  // --- Dispatch to Selected Hospital ---
  bookAmbulanceWithHospital(hospitalId, requestDetails) {
    const targetHosp = this.state.hospitals[hospitalId];
    if (!targetHosp) return null;

    const conditionName = requestDetails.condition || "Accident / Trauma";
    const rules = NAGPUR_DATA.conditionRules[conditionName] || NAGPUR_DATA.conditionRules['Accident / Trauma'];

    this.state.activeEmergency.destinationHospitalId = hospitalId;
    this.state.activeEmergency.hospital = {
      id: targetHosp.id,
      name: targetHosp.name,
      code: targetHosp.code,
      locality: targetHosp.locality,
      contact: targetHosp.emergencyContact
    };
    this.state.activeEmergency.patient.name = requestDetails.patientName || "Rajesh Kumar";
    this.state.activeEmergency.patient.age = parseInt(requestDetails.age) || 45;
    this.state.activeEmergency.patient.condition = conditionName;
    this.state.activeEmergency.patient.severity = requestDetails.severity || "CRITICAL";
    this.state.activeEmergency.pickup.name = requestDetails.locality || "Dharampeth, Nagpur";
    this.state.activeEmergency.etaSeconds = 892; // 14m 52s
    this.state.activeEmergency.initialEtaSeconds = 1080;
    this.state.activeEmergency.journeyStep = 4; // Hospital alert active
    this.state.activeEmergency.ambulanceStatus = "EN ROUTE";
    this.state.activeEmergency.is15mAlertTriggered = true;
    this.state.activeEmergency.is15mAlertAccepted = false;
    this.state.activeEmergency.requiredResources = rules.requiredResources;

    // Create targeted alert on SELECTED hospital ONLY
    targetHosp.activeAlert15m = {
      id: this.state.activeEmergency.id,
      isTriggered: true,
      isAccepted: false,
      acceptedTimestamp: null,
      patientName: this.state.activeEmergency.patient.name,
      age: this.state.activeEmergency.patient.age,
      gender: this.state.activeEmergency.patient.gender,
      condition: conditionName,
      severity: requestDetails.severity || "CRITICAL",
      bloodGroup: this.state.activeEmergency.patient.bloodGroup,
      ambulanceCode: "ZM-1024",
      etaMinutes: 14,
      etaSeconds: 892,
      requiredResources: rules.requiredResources,
      vitals: { hr: 114, bp: "142/92", spO2: "93%" }
    };

    const existingQueueItem = targetHosp.inboundQueue.find(p => p.id === this.state.activeEmergency.id);
    if (!existingQueueItem) {
      targetHosp.inboundQueue.unshift({
        id: this.state.activeEmergency.id,
        patientName: this.state.activeEmergency.patient.name,
        age: this.state.activeEmergency.patient.age,
        condition: conditionName,
        severity: requestDetails.severity || "CRITICAL",
        ambulanceCode: "ZM-1024",
        etaMinutes: 14,
        etaSeconds: 892,
        assignedDoctor: "Dr. S. Deshmukh",
        bedStatus: "ICU / Trauma Unit Reserved",
        isAlert15m: true,
        accepted: false
      });
      targetHosp.incomingPatientsCount = targetHosp.inboundQueue.length;
    }

    // Clear alert from other hospitals
    Object.keys(this.state.hospitals).forEach(hid => {
      if (hid !== hospitalId && this.state.hospitals[hid].activeAlert15m && this.state.hospitals[hid].activeAlert15m.id === this.state.activeEmergency.id) {
        this.state.hospitals[hid].activeAlert15m = null;
      }
    });

    this.saveState();
    this.notify('EMERGENCY_UPDATED', this.state.activeEmergency);
    this.notify('HOSPITAL_DATA_UPDATED', targetHosp);
    return this.state.activeEmergency;
  }

  // --- Hospital Portal: Accept & Prepare ---
  acceptAndPrepare15mAlert(hospitalId = null) {
    const hid = hospitalId || this.getCurrentHospitalId();
    const hosp = this.state.hospitals[hid];
    if (!hosp || !hosp.activeAlert15m) return null;

    hosp.activeAlert15m.isAccepted = true;
    hosp.activeAlert15m.acceptedTimestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (hosp.icuBedsAvailable > 0) hosp.icuBedsAvailable -= 1;
    if (hosp.ventilatorsAvailable > 0) hosp.ventilatorsAvailable -= 1;
    if (hosp.traumaUnitsAvailable > 0) hosp.traumaUnitsAvailable -= 1;

    const patientInQueue = hosp.inboundQueue.find(p => p.id === hosp.activeAlert15m.id);
    if (patientInQueue) {
      patientInQueue.accepted = true;
      patientInQueue.bedStatus = "✓ ICU-04 & Trauma Bay Locked";
    }

    if (this.state.activeEmergency.destinationHospitalId === hid) {
      this.state.activeEmergency.is15mAlertAccepted = true;
      this.state.activeEmergency.acceptedTimestamp = hosp.activeAlert15m.acceptedTimestamp;
    }

    this.saveState();
    this.notify('ALERT_15M_ACCEPTED', hosp.activeAlert15m);
    this.notify('HOSPITAL_DATA_UPDATED', hosp);
    this.notify('EMERGENCY_UPDATED', this.state.activeEmergency);
    return hosp.activeAlert15m;
  }

  registerCitizenDonor(donorData) {
    const newDonor = {
      id: `donor-${Date.now()}`,
      name: donorData.name || this.state.session.citizen.name,
      bloodGroup: donorData.bloodGroup || "O+",
      locality: donorData.locality || "Dharampeth",
      lat: 21.1440,
      lng: 79.0630,
      distanceKm: 2.5,
      status: "Available",
      lastDonated: donorData.lastDonated || "Never (New Donor)",
      donationsCount: parseInt(donorData.previousDonations) || 0,
      responseTimeAvg: "5 mins",
      phoneMasked: "+91 98220 •••••",
      verified: true
    };
    this.state.registeredDonors.unshift(newDonor);
    this.state.session.citizen.isRegisteredDonor = true;
    this.saveState();
    this.notify('DONOR_REGISTERED', newDonor);
    return newDonor;
  }

  contactDonor(donorId) {
    this.state.contactedDonors[donorId] = {
      timestamp: new Date().toISOString(),
      status: "Dispatched via SMS & WhatsApp"
    };
    this.saveState();
    this.notify('DONOR_CONTACTED', { donorId });
  }

  createBloodRequest(requestData) {
    const newReq = {
      id: `BLD-REQ-${Math.floor(100 + Math.random() * 900)}`,
      patientName: requestData.patientName,
      bloodGroup: requestData.bloodGroup,
      unitsRequired: parseInt(requestData.unitsRequired) || 2,
      urgency: requestData.urgency || "CRITICAL",
      hospital: requestData.hospital || "Nagpur Central Emergency Hospital",
      requestedAt: "Just now",
      status: "Searching Donors",
      matchedDonorsCount: 3
    };
    this.state.bloodRequests.unshift(newReq);
    this.saveState();
    this.notify('BLOOD_REQUEST_CREATED', newReq);
    return newReq;
  }

  getActiveEmergency() {
    return this.state.activeEmergency;
  }

  getBloodRequests() {
    return this.state.bloodRequests;
  }
}

// Global state instance
window.medStore = new MedConnectStore();
