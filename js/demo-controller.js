/**
 * ZERO-MILE MEDCONNECT — 60-90 SECOND HACKATHON PRESENTATION CONTROLLER
 * Demonstrates: Citizen Request -> Condition-Based Smart Hospital Recommendation ->
 * Citizen selects NCEH001 -> Ambulance Tracking -> 15m Hospital Alert on NCEH001 ->
 * Accept & Prepare -> Data Isolation verification across 3 Hospitals!
 */

class MedConnectDemoController {
  constructor() {
    this.isRunning = false;
    this.isPaused = false;
    this.currentStep = 0;
    this.speedMultiplier = 1;
    this.timer = null;

    this.steps = [
      {
        id: "step-1",
        title: "1. Citizen Emergency: Condition Selection",
        description: "Citizen Rajesh Kumar (45, Dharampeth) triggers emergency for 'Accident / Trauma' (Critical Severity).",
        judgeInsight: "💡 Triage rules determine immediate need for Trauma Unit, ICU Bed, and Ventilator.",
        etaSeconds: 1080,
        speedKmh: 45,
        action: () => {
          window.medStore.loginAsCitizen({ name: "Rajesh Kumar", locality: "Dharampeth" });
          window.app.openRequestAmbulanceStep1();
          window.app.showToast("👤 Citizen SOS: Selected 'Accident / Trauma' (Critical)", "critical");
        }
      },
      {
        id: "step-2",
        title: "2. Smart Hospital Recommendation Engine",
        description: "System evaluates all 3 demo hospitals: NCEH001 (96% Match), OCMC002 (78%), CIEC003 (51% - Trauma Unavailable).",
        judgeInsight: "⭐ CLINICAL LOGIC: CIEC003 is NOT recommended despite shorter distance because it lacks an open Trauma Unit.",
        etaSeconds: 1020,
        speedKmh: 50,
        action: () => {
          window.app.showHospitalRecommendations("Accident / Trauma", "CRITICAL", "Dharampeth");
          window.app.showToast("🏥 Smart Hospital Evaluation: Ranked 3 Nagpur Hospitals", "primary");
        }
      },
      {
        id: "step-3",
        title: "3. Citizen Selects Nagpur Central (NCEH001)",
        description: "Citizen selects Nagpur Central Emergency Hospital (96% Match). Ambulance ZM-1024 assigned & en route.",
        judgeInsight: "💡 Explicit citizen consent paired with algorithmically optimal hospital matching.",
        etaSeconds: 960,
        speedKmh: 64,
        action: () => {
          window.medStore.bookAmbulanceWithHospital("NCEH001", {
            patientName: "Rajesh Kumar",
            age: 45,
            condition: "Accident / Trauma",
            severity: "CRITICAL",
            locality: "Dharampeth"
          });
          window.app.switchView('ambulance');
          if (window.nagpurMap) window.nagpurMap.focusAmbulance();
          window.app.showToast("Ambulance ZM-1024 Dispatched to Nagpur Central Emergency Hospital", "success");
        }
      },
      {
        id: "step-4",
        title: "4. Live Telemetry & 15-Minute Threshold",
        description: "Ambulance speeds along Wardha Road. ETA reaches 14:52 -> 15-Minute Pre-Arrival Alert triggers!",
        judgeInsight: "⭐ THE CORE INNOVATION: Selected hospital receives 15 minutes of advance digital preparation runway.",
        etaSeconds: 892,
        speedKmh: 68,
        action: () => {
          window.app.switchView('ambulance');
          if (window.medAudio) window.medAudio.playEmergencyAlert();
          window.app.showToast("🚨 15-MINUTE ALERT: Critical Patient 14:52 away from NCEH001!", "critical");
        }
      },
      {
        id: "step-5",
        title: "5. Hospital Portal: NCEH001 Command Center",
        description: "Logged into Nagpur Central Emergency Hospital (NCEH001). Command Center flashes Critical Inbound Alert.",
        judgeInsight: "💡 Multi-Hospital Architecture: Alert is delivered ONLY to NCEH001 with patient telemetry & ECG.",
        etaSeconds: 780,
        speedKmh: 62,
        action: () => {
          window.medStore.loginAsHospital("NCEH001");
          window.app.switchView('hospital');
          if (window.medAudio) window.medAudio.playEmergencyAlert();
        }
      },
      {
        id: "step-6",
        title: "6. Hospital Accepts & Prepares Resources",
        description: "ER Director clicks ACCEPT & PREPARE. ICU Bed #04 & Trauma Bay locked; EOC counters update live.",
        judgeInsight: "💡 Bi-directional resource lock guarantees zero bed contention when wheels touch the ground.",
        etaSeconds: 600,
        speedKmh: 58,
        action: () => {
          window.medStore.acceptAndPrepare15mAlert("NCEH001");
          if (window.medAudio) window.medAudio.playSuccessChime();
          window.app.showToast("✓ PREPARATION CONFIRMED: ICU Bed #04 & Trauma Bay Locked!", "success");
        }
      },
      {
        id: "step-7",
        title: "7. Verifying Multi-Hospital Data Isolation",
        description: "Switching to Orange City Medical Center (OCMC002): Dashboard does NOT show Rajesh Kumar's alert.",
        judgeInsight: "🔒 DATA ISOLATION: Hospital B cannot view or tamper with Hospital A's emergency resources or queues.",
        etaSeconds: 420,
        speedKmh: 55,
        action: () => {
          window.medStore.loginAsHospital("OCMC002");
          window.app.switchView('hospital');
          window.app.showToast("🔒 Switched to OCMC002: Independent Queue Verified (Zero Alert Bleed)", "neutral");
        }
      },
      {
        id: "step-8",
        title: "8. Return to NCEH001 & Ambulance Arrival",
        description: "Ambulance ZM-1024 approaches NCEH001 Emergency Bay with Trauma Team Alpha standing by.",
        judgeInsight: "💡 Paramedic handover takes 0 seconds because all vitals were transmitted in advance.",
        etaSeconds: 60,
        speedKmh: 35,
        action: () => {
          window.medStore.loginAsHospital("NCEH001");
          window.app.switchView('ambulance');
          if (window.nagpurMap) window.nagpurMap.focusAmbulance();
        }
      },
      {
        id: "step-9",
        title: "9. Zero-Delay Admission Completed!",
        description: "Patient admitted immediately to pre-warmed Trauma Unit. 28 minutes saved in the Golden Hour!",
        judgeInsight: "🏆 RESULT: Zero-Mile MedConnect turns chaotic emergency arrivals into structured, zero-delay admissions.",
        etaSeconds: 0,
        speedKmh: 0,
        action: () => {
          window.app.switchView('hospital');
          if (window.medAudio) window.medAudio.playSuccessChime();
          window.app.showToast("🏆 PATIENT ADMITTED TO NCEH001: Zero Admission Delay Achieved!", "success");
          this.stop();
        }
      }
    ];
  }

  start() {
    this.isRunning = true;
    this.isPaused = false;
    this.currentStep = 0;
    this.runStep(0);
    this.updateHUD();
  }

  stop() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.timer) clearTimeout(this.timer);
    this.updateHUD();
  }

  pause() {
    this.isPaused = true;
    if (this.timer) clearTimeout(this.timer);
    this.updateHUD();
  }

  resume() {
    if (!this.isRunning) {
      this.start();
      return;
    }
    this.isPaused = false;
    this.runStep(this.currentStep);
    this.updateHUD();
  }

  nextStep() {
    if (this.currentStep < this.steps.length - 1) {
      this.currentStep++;
      this.executeStep(this.currentStep);
    }
  }

  prevStep() {
    if (this.currentStep > 0) {
      this.currentStep--;
      this.executeStep(this.currentStep);
    }
  }

  setSpeed(multiplier) {
    this.speedMultiplier = multiplier;
    this.updateHUD();
  }

  executeStep(index) {
    if (index >= this.steps.length) return;
    const step = this.steps[index];
    this.currentStep = index;

    step.action();

    const wp = NAGPUR_DATA.demoRouteWaypoints[Math.min(index, NAGPUR_DATA.demoRouteWaypoints.length - 1)];
    if (wp) {
      window.medStore.updateAmbulanceTelemetry(wp.lat, wp.lng, step.etaSeconds, step.speedKmh, index);
      if (window.nagpurMap) {
        window.nagpurMap.updateAmbulancePosition(wp.lat, wp.lng);
      }
    }

    this.updateHUD();
  }

  runStep(index) {
    if (!this.isRunning || this.isPaused) return;
    if (index >= this.steps.length) {
      this.stop();
      return;
    }

    this.executeStep(index);

    const baseStepDurationMs = 7500;
    const duration = baseStepDurationMs / this.speedMultiplier;

    this.timer = setTimeout(() => {
      if (this.isRunning && !this.isPaused) {
        this.runStep(index + 1);
      }
    }, duration);
  }

  updateHUD() {
    const bannerText = document.getElementById('demoBannerText');
    const hudStepTitle = document.getElementById('hudStepTitle');
    const hudStepDesc = document.getElementById('hudStepDesc');
    const hudInsightText = document.getElementById('hudInsightText');
    const playPauseBtn = document.getElementById('demoPlayPauseBtn');
    const demoProgressFill = document.getElementById('demoProgressFill');

    const step = this.steps[this.currentStep] || this.steps[0];

    if (bannerText) {
      bannerText.innerHTML = `<strong>${step.title}</strong>: ${step.description}`;
    }
    if (hudStepTitle) {
      hudStepTitle.innerText = step.title;
    }
    if (hudStepDesc) {
      hudStepDesc.innerText = step.description;
    }
    if (hudInsightText) {
      hudInsightText.innerHTML = `<strong>JUDGE INSIGHT:</strong> ${step.judgeInsight}`;
    }
    if (playPauseBtn) {
      playPauseBtn.innerHTML = (this.isRunning && !this.isPaused) ? '⏸ Pause' : '▶ Play';
    }
    if (demoProgressFill) {
      const pct = Math.round(((this.currentStep + 1) / this.steps.length) * 100);
      demoProgressFill.style.width = `${pct}%`;
    }
  }
}

// Global demo controller instance
window.demoController = new MedConnectDemoController();
