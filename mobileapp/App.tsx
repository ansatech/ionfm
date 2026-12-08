import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { COLORS } from './src/theme';
import {
  Asset,
  AssetFormResult,
  Job,
  JobOutcome,
  PurchaseOrder,
  VanItem,
  Visit,
} from './src/types';
import {
  addDaysYmd,
  createInitialJobs,
  ENGINEERS,
  INITIAL_VAN_STOCK,
  nowHM,
  todayYmd,
} from './src/data/prototypeData';
import { visitStateOf } from './src/components/Common';
import { ScheduleScreen } from './src/screens/ScheduleScreen';
import { JobDetailScreen } from './src/screens/JobDetailScreen';
import {
  AssetDetailScreen,
  AssetFormScreen,
} from './src/screens/AssetScreens';
import {
  MaterialsScreen,
  RaisePOScreen,
} from './src/screens/MaterialsAndPOScreens';
import {
  ClientsScreen,
  MeScreen,
} from './src/screens/ClientsAndMeScreens';

type TabKey = 'sched' | 'cli' | 'me';
type SubScreen = 'today' | 'job' | 'asset' | 'form' | 'mat' | 'po';

export default function App() {
  const [engCode, setEngCode] = useState<string>('JM');
  const [tab, setTab] = useState<TabKey>('sched');
  const [scr, setScr] = useState<SubScreen>('today');
  const [date, setDate] = useState<string>(todayYmd());
  const [jobs, setJobs] = useState<Job[]>(() => createInitialJobs());
  const [vanStock, setVanStock] = useState<Record<string, VanItem[]>>(
    () => JSON.parse(JSON.stringify(INITIAL_VAN_STOCK)),
  );
  const [clock, setClock] = useState<
    Record<string, { on?: string; off?: string }>
  >({});
  const [selectedJobNo, setSelectedJobNo] = useState<number | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [formOrigin, setFormOrigin] = useState<'job' | 'asset'>('job');
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 2600);
  };

  const engineer =
    ENGINEERS.find((e) => e.code === engCode) || ENGINEERS[0];

  const dayVisits = useMemo(() => {
    const out: { job: Job; visit: Visit }[] = [];
    jobs.forEach((job) => {
      job.visits.forEach((visit) => {
        if (visit.eng === engCode && visit.date === date) {
          out.push({ job, visit });
        }
      });
    });
    return out.sort((a, b) => a.visit.start.localeCompare(b.visit.start));
  }, [jobs, engCode, date]);

  const activeVisit = useMemo(() => {
    const today = todayYmd();
    for (const job of jobs) {
      for (const v of job.visits) {
        if (
          v.eng === engCode &&
          v.date === today &&
          ['travel', 'onsite'].includes(visitStateOf(v))
        ) {
          return { job, visit: v };
        }
      }
    }
    return null;
  }, [jobs, engCode]);

  const currentJob = jobs.find((j) => j.no === selectedJobNo) || null;
  const currentVisit =
    currentJob?.visits.find((v) => v.id === selectedVisitId) || null;
  const currentAsset =
    currentJob?.assets.find((a) => a.id === selectedAssetId) || null;

  const updateVisit = (
    jobNo: number,
    visitId: string,
    updater: (v: Visit) => Visit,
  ) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== jobNo
          ? j
          : {
              ...j,
              visits: j.visits.map((v) => (v.id === visitId ? updater(v) : v)),
            },
      ),
    );
  };

  const handleClockAction = (action: 'on' | 'off') => {
    const t = nowHM();
    if (action === 'on') {
      setClock((prev) => ({ ...prev, [engCode]: { ...prev[engCode], on: t } }));
      showToast(`Clocked on at ${t}`);
    } else {
      if (activeVisit) {
        showToast('Finish your current job before clocking off');
        return;
      }
      setClock((prev) => ({
        ...prev,
        [engCode]: { ...prev[engCode], off: t },
      }));
      showToast(`Clocked off at ${t}`);
    }
  };

  const handleStartTravel = () => {
    if (!currentJob || !currentVisit) return;
    if (!clock[engCode]?.on) {
      showToast('Clock on first, from the Schedule page');
      return;
    }
    if (activeVisit && activeVisit.visit.id !== currentVisit.id) {
      showToast(`Finish job ${activeVisit.job.no} first`);
      return;
    }
    const t = nowHM();
    updateVisit(currentJob.no, currentVisit.id, (v) => ({ ...v, trav: t }));
    showToast('Travel started. Drive safe');
  };

  const handleArrive = () => {
    if (!currentJob || !currentVisit) return;
    if (!clock[engCode]?.on) {
      showToast('Clock on first, from the Schedule page');
      return;
    }
    if (activeVisit && activeVisit.visit.id !== currentVisit.id) {
      showToast(`Finish job ${activeVisit.job.no} first`);
      return;
    }
    const t = nowHM();
    updateVisit(currentJob.no, currentVisit.id, (v) => ({
      ...v,
      trav: v.trav || t,
      arr: t,
      outcome: 'On site',
      left: undefined,
    }));
    showToast('Arrived. Job is now in progress');
  };

  const handleReopen = () => {
    if (!currentJob || !currentVisit) return;
    const t = nowHM();
    const newVid = 'r-' + Date.now();
    const newVisit: Visit = {
      id: newVid,
      eng: engCode,
      date: todayYmd(),
      start: t,
      end: t,
      outcome: 'Booked',
      ret: true,
      note: currentVisit.note,
      enote: currentVisit.enote,
    };
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== currentJob.no
          ? j
          : { ...j, visits: [...j.visits, newVisit] },
      ),
    );
    setSelectedVisitId(newVid);
    setDate(todayYmd());
    showToast('Reopened. Start travel or tap Arrived on site');
  };

  const handleSaveAssetForm = (result: AssetFormResult) => {
    if (!currentJob) return;
    setJobs((prev) =>
      prev.map((j) =>
        j.no !== currentJob.no
          ? j
          : {
              ...j,
              aforms: { ...j.aforms, [result.assetId]: result },
            },
      ),
    );
    const failed = result.answers.includes('Fail');
    showToast(
      failed ? 'Saved. Asset failed, remedials noted' : 'Saved. Asset passed',
    );
    setScr(formOrigin === 'asset' ? 'asset' : 'job');
  };

  const handleCompleteJob = (payload: {
    outcome: JobOutcome;
    note: string;
    enote: string;
    parts: string;
    cname: string;
    csig: string;
    esig: string;
  }) => {
    if (!currentJob || !currentVisit) return;
    const t = nowHM();
    updateVisit(currentJob.no, currentVisit.id, (v) => ({
      ...v,
      left: t,
      outcome:
        payload.outcome === 'Complete' || payload.outcome === 'End of day'
          ? 'Completed'
          : payload.outcome,
      out2: payload.outcome,
      note: payload.note,
      enote: payload.enote,
      partsNeeded: payload.parts,
      cname: payload.cname,
      csig: payload.csig,
      esig: payload.esig,
    }));
    showToast(
      payload.outcome === 'Complete'
        ? 'Job complete. Sent to the office'
        : 'Visit sent to the office',
    );
    setScr('today');
  };

  const renderContent = () => {
    if (tab === 'cli') return <ClientsScreen />;
    if (tab === 'me') {
      return (
        <MeScreen
          engineer={engineer}
          vanStock={vanStock[engCode] || []}
          onSwitchEngineer={(code) => {
            setEngCode(code);
            setScr('today');
            showToast(`Switched to ${ENGINEERS.find((e) => e.code === code)?.name}`);
          }}
        />
      );
    }

    if (scr === 'job' && currentJob && currentVisit) {
      return (
        <JobDetailScreen
          job={currentJob}
          visit={currentVisit}
          engineerName={engineer.name}
          onBack={() => setScr('today')}
          onStartTravel={handleStartTravel}
          onArrive={handleArrive}
          onReopen={handleReopen}
          onOpenAsset={(a: Asset) => {
            setSelectedAssetId(a.id);
            setScr('asset');
          }}
          onOpenAssetForm={(a: Asset) => {
            setSelectedAssetId(a.id);
            setFormOrigin('job');
            setScr('form');
          }}
          onAddPhoto={() => {
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no
                  ? j
                  : { ...j, mediaCount: j.mediaCount + 1 },
              ),
            );
            showToast('Photo added to visit');
          }}
          onOpenMaterials={() => setScr('mat')}
          onOpenRaisePO={() => setScr('po')}
          onCompleteJob={handleCompleteJob}
        />
      );
    }

    if (scr === 'asset' && currentJob && currentVisit && currentAsset) {
      return (
        <AssetDetailScreen
          asset={currentAsset}
          canEditForm={visitStateOf(currentVisit) === 'onsite'}
          hasForm={!!currentJob.aforms[currentAsset.id]}
          onBack={() => setScr('job')}
          onOpenForm={() => {
            setFormOrigin('asset');
            setScr('form');
          }}
        />
      );
    }

    if (scr === 'form' && currentJob && currentAsset) {
      return (
        <AssetFormScreen
          asset={currentAsset}
          engineerName={engineer.name}
          existing={currentJob.aforms[currentAsset.id]}
          onBack={() => setScr(formOrigin === 'asset' ? 'asset' : 'job')}
          onSave={handleSaveAssetForm}
        />
      );
    }

    if (scr === 'mat' && currentJob) {
      return (
        <MaterialsScreen
          vanItems={vanStock[engCode] || []}
          engineerName={engineer.name}
          onBack={() => setScr('job')}
          onSave={(newLines, deductions) => {
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no
                  ? j
                  : {
                      ...j,
                      lines: [
                        ...j.lines,
                        ...newLines.map((l, i) => ({
                          ...l,
                          id: `m-${Date.now()}-${i}`,
                        })),
                      ],
                    },
              ),
            );
            if (Object.keys(deductions).length > 0) {
              setVanStock((prev) => ({
                ...prev,
                [engCode]: (prev[engCode] || []).map((item) => ({
                  ...item,
                  qty: Math.max(0, item.qty - (deductions[item.id] || 0)),
                })),
              }));
            }
            showToast('Materials added to job');
            setScr('job');
          }}
        />
      );
    }

    if (scr === 'po' && currentJob) {
      return (
        <RaisePOScreen
          jobNo={currentJob.no}
          engineerName={engineer.name}
          onBack={() => setScr('job')}
          onSave={(po: PurchaseOrder) => {
            setJobs((prev) =>
              prev.map((j) =>
                j.no !== currentJob.no ? j : { ...j, pos: [...j.pos, po] },
              ),
            );
            showToast(`${po.no} raised for ${po.supplier}`);
            setScr('job');
          }}
        />
      );
    }

    return (
      <ScheduleScreen
        date={date}
        onChangeDate={(delta) => setDate((d) => addDaysYmd(d, delta))}
        clockState={clock[engCode]}
        onClockAction={handleClockAction}
        visits={dayVisits}
        onOpenJob={(jobNo, visitId) => {
          setSelectedJobNo(jobNo);
          setSelectedVisitId(visitId);
          setScr('job');
        }}
      />
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.outer} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <View style={styles.phoneFrame}>
          {/* Top Brand Bar */}
          <View style={styles.brandBar}>
            <View style={styles.brandLeft}>
              <View style={styles.brandDot} />
              <Text style={styles.brandText}>ION Engineer</Text>
            </View>
            <TouchableOpacity
              style={styles.engBadge}
              onPress={() => setTab('me')}
            >
              <Text style={styles.engBadgeText}>{engineer.code}</Text>
            </TouchableOpacity>
          </View>

          {/* Main Screen */}
          <View style={styles.screenBody}>{renderContent()}</View>

          {/* Toast */}
          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {/* Bottom Tab Bar */}
          <View style={styles.tabBar}>
            {(
              [
                ['sched', 'calendar', 'Schedule'],
                ['cli', 'briefcase', 'Clients'],
                ['me', 'user', 'Me'],
              ] as const
            ).map(([k, icon, label]) => {
              const active = tab === k;
              return (
                <TouchableOpacity
                  key={k}
                  style={styles.tabBtn}
                  onPress={() => {
                    if (k === 'sched' && tab === 'sched') {
                      setScr('today');
                    }
                    setTab(k);
                  }}
                >
                  <Feather
                    name={icon}
                    size={20}
                    color={active ? COLORS.limeInk : COLORS.muted}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      active && { color: COLORS.limeInk, fontWeight: '800' },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: COLORS.ground,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 460 : undefined,
    backgroundColor: COLORS.ground,
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: COLORS.line,
  },
  brandBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  brandLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.lime,
  },
  brandText: { fontSize: 15, fontWeight: '800', color: COLORS.head },
  engBadge: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeLine,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  engBadgeText: { fontSize: 12, fontWeight: '800', color: COLORS.limeInk },
  screenBody: { flex: 1 },
  toast: {
    position: 'absolute',
    bottom: 72,
    left: 16,
    right: 16,
    backgroundColor: COLORS.head,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  toastText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingVertical: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: { fontSize: 11.5, fontWeight: '600', color: COLORS.muted },
});
