import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { Job, Visit } from '../types';
import { formatDayHeading } from '../data/prototypeData';
import {
  ContactRow,
  ImpBanner,
  openMaps,
  StatusChip,
  TypeBadge,
  visitStateOf,
} from '../components/Common';

interface ScheduleScreenProps {
  date: string;
  onChangeDate: (delta: number) => void;
  clockState?: { on?: string; off?: string };
  onClockAction: (action: 'on' | 'off') => void;
  visits: { job: Job; visit: Visit }[];
  onOpenJob: (jobNo: number, visitId: string) => void;
}

export const ScheduleScreen: React.FC<ScheduleScreenProps> = ({
  date,
  onChangeDate,
  clockState,
  onClockAction,
  visits,
  onOpenJob,
}) => {
  const { sub, title, isToday } = formatDayHeading(date);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.dateNav}>
          <TouchableOpacity
            style={styles.dateArrow}
            onPress={() => onChangeDate(-1)}
          >
            <Feather name="chevron-left" size={18} color={COLORS.head} />
          </TouchableOpacity>
          <View>
            <Text style={styles.dateSub}>{sub}</Text>
            <Text style={styles.dateTitle}>{title}</Text>
          </View>
          <TouchableOpacity
            style={styles.dateArrow}
            onPress={() => onChangeDate(1)}
          >
            <Feather name="chevron-right" size={18} color={COLORS.head} />
          </TouchableOpacity>
        </View>

        {isToday ? (
          !clockState?.on ? (
            <TouchableOpacity
              style={styles.clockOnBtn}
              onPress={() => onClockAction('on')}
            >
              <Feather name="clock" size={14} color="#21360A" />
              <Text style={styles.clockOnText}>Clock on</Text>
            </TouchableOpacity>
          ) : clockState.off ? (
            <View style={styles.clockOffBadge}>
              <Text style={styles.clockOffBadgeText}>
                Off {clockState.off}
              </Text>
            </View>
          ) : (
            <View style={styles.clockedInPill}>
              <Feather name="clock" size={13} color={COLORS.limeInk} />
              <Text style={styles.clockedInText}>On {clockState.on}</Text>
              <TouchableOpacity onPress={() => onClockAction('off')}>
                <Text style={styles.clockOffLink}>Clock off</Text>
              </TouchableOpacity>
            </View>
          )
        ) : null}
      </View>

      {visits.length === 0 ? (
        <View style={styles.emptyBox}>
          <Feather name="calendar" size={28} color={COLORS.faint} />
          <Text style={styles.emptyText}>No visits booked.</Text>
        </View>
      ) : (
        visits.map(({ job, visit }) => {
          const st = visitStateOf(visit);
          const overdueCount = job.assets.filter((a) => a.overdueDays > 0).length;

          if (st === 'done') {
            return (
              <TouchableOpacity
                key={visit.id}
                style={[styles.card, styles.cardDone]}
                onPress={() => onOpenJob(job.no, visit.id)}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.jobNo}>{job.no}</Text>
                  <Text style={styles.timeText}>
                    {visit.arr} to {visit.left}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <StatusChip state={st} outcome={visit.out2 || visit.outcome} />
                </View>
                <Text style={styles.jobTitle}>{job.name || job.cat}</Text>
                <Text style={styles.mutedText}>{job.client}</Text>
              </TouchableOpacity>
            );
          }

          return (
            <View
              key={visit.id}
              style={[
                styles.card,
                st === 'onsite' && styles.cardOnsite,
                st === 'travel' && styles.cardTravel,
              ]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.jobNo}>{job.no}</Text>
                <Text style={styles.timeText}>{visit.start}</Text>
                <TypeBadge type={job.type} />
                <View style={{ flex: 1 }} />
                <StatusChip state={st} isReturn={visit.ret} />
              </View>

              <TouchableOpacity
                onPress={() => onOpenJob(job.no, visit.id)}
                style={{ marginTop: 6 }}
              >
                <Text style={styles.jobTitle}>{job.name || job.cat}</Text>
                <Text style={styles.clientText}>{job.client}</Text>
              </TouchableOpacity>

              {job.desc ? (
                <Text style={styles.descPreview} numberOfLines={2}>
                  {job.desc}
                </Text>
              ) : null}

              <View style={styles.addrRow}>
                <Feather name="map-pin" size={14} color={COLORS.muted} />
                <Text style={styles.addrText}>{job.address}</Text>
                <TouchableOpacity
                  style={styles.navBtn}
                  onPress={() => openMaps(job.address)}
                >
                  <Feather name="navigation" size={12} color={COLORS.head} />
                  <Text style={styles.navBtnText}>Navigate</Text>
                </TouchableOpacity>
              </View>

              <ImpBanner note={job.engNotes} important={job.engImp} />

              {job.contacts.length > 0 ? (
                <View style={styles.contactsWrap}>
                  {job.contacts.map((c, idx) => (
                    <ContactRow key={idx} contact={c} />
                  ))}
                </View>
              ) : null}

              {job.type === 'service' && job.assets.length > 0 ? (
                <View style={styles.assetStrip}>
                  <Feather name="shield" size={14} color={COLORS.limeInk} />
                  <Text style={styles.assetStripText}>
                    {job.assets.length} asset{job.assets.length === 1 ? '' : 's'} to
                    service
                    {overdueCount > 0 ? `, ${overdueCount} overdue` : ''}
                  </Text>
                </View>
              ) : null}

              {job.docs.length > 0 ? (
                <View style={styles.docBadgeRow}>
                  <Feather name="file-text" size={14} color={COLORS.muted} />
                  <Text style={styles.docBadgeText}>
                    {job.docs.length} attachment{job.docs.length === 1 ? '' : 's'}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.openBtn}
                onPress={() => onOpenJob(job.no, visit.id)}
              >
                <Text style={styles.openBtnText}>
                  {st === 'booked' ? 'Open job' : 'Continue job'}
                </Text>
                <Feather name="chevron-right" size={16} color="#21360A" />
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { padding: 14, paddingBottom: 28, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  dateNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateSub: { fontSize: 11.5, fontWeight: '600', color: COLORS.muted },
  dateTitle: { fontSize: 18, fontWeight: '800', color: COLORS.head },
  clockOnBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.lime,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  clockOnText: { fontSize: 12.5, fontWeight: '800', color: '#21360A' },
  clockedInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeLine,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  clockedInText: { fontSize: 12, fontWeight: '700', color: COLORS.limeInk },
  clockOffLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.head,
    textDecorationLine: 'underline',
    marginLeft: 4,
  },
  clockOffBadge: {
    backgroundColor: COLORS.soft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  clockOffBadgeText: { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 36,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  emptyText: { fontSize: 14, color: COLORS.muted, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 6,
  },
  cardDone: { opacity: 0.8 },
  cardOnsite: { borderColor: COLORS.lime, borderWidth: 1.5 },
  cardTravel: { borderColor: COLORS.amber, borderWidth: 1.5 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  jobNo: { fontSize: 13, fontWeight: '800', color: COLORS.head },
  timeText: { fontSize: 12.5, fontWeight: '600', color: COLORS.muted },
  jobTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.head },
  clientText: { fontSize: 13, fontWeight: '600', color: COLORS.muted, marginTop: 2 },
  mutedText: { fontSize: 12.5, color: COLORS.muted },
  descPreview: { fontSize: 13, color: COLORS.ink, lineHeight: 18, marginTop: 2 },
  addrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  addrText: { flex: 1, fontSize: 12.5, color: COLORS.ink },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  navBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  contactsWrap: { marginTop: 2 },
  assetStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.limeSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 4,
  },
  assetStripText: { fontSize: 12.5, fontWeight: '700', color: COLORS.limeInk },
  docBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  docBadgeText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.lime,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 8,
  },
  openBtnText: { fontSize: 14, fontWeight: '800', color: '#21360A' },
});
