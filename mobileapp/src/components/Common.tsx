import React from 'react';
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, STATUS_COLORS, TYPE_LABELS } from '../theme';
import { Contact, Visit, VisitState } from '../types';

export function visitStateOf(v: Visit): VisitState {
  if (v.left) return 'done';
  if (v.arr) return 'onsite';
  if (v.trav) return 'travel';
  return 'booked';
}

export function openMaps(address: string) {
  const url =
    'https://www.google.com/maps/dir/?api=1&destination=' +
    encodeURIComponent(address);
  Linking.openURL(url).catch(() => {});
}

export function callPhone(phone: string) {
  const clean = phone.replace(/\s/g, '');
  Linking.openURL(`tel:${clean}`).catch(() => {});
}

export const TypeBadge: React.FC<{ type: string }> = ({ type }) => {
  const info = TYPE_LABELS[type] || {
    label: type,
    bg: COLORS.soft,
    fg: COLORS.head,
  };
  return (
    <View style={[styles.typeBadge, { backgroundColor: info.bg }]}>
      <Text style={[styles.typeBadgeText, { color: info.fg }]}>
        {info.label}
      </Text>
    </View>
  );
};

export const StatusChip: React.FC<{ state: VisitState; outcome?: string; isReturn?: boolean }> = ({
  state,
  outcome,
  isReturn,
}) => {
  if (state === 'travel') {
    return (
      <View style={[styles.chip, { backgroundColor: COLORS.amberSoft }]}>
        <Feather name="truck" size={12} color={COLORS.amberInk} />
        <Text style={[styles.chipText, { color: COLORS.amberInk }]}>
          Travelling
        </Text>
      </View>
    );
  }
  if (state === 'onsite') {
    return (
      <View style={[styles.chip, { backgroundColor: COLORS.limeSoft }]}>
        <Feather name="map-pin" size={12} color={COLORS.limeInk} />
        <Text style={[styles.chipText, { color: COLORS.limeInk }]}>On site</Text>
      </View>
    );
  }
  if (state === 'done') {
    const c = (outcome && STATUS_COLORS[outcome]) || COLORS.green;
    return (
      <View style={[styles.chip, { backgroundColor: COLORS.greenSoft }]}>
        <View style={[styles.dot, { backgroundColor: c }]} />
        <Text style={[styles.chipText, { color: COLORS.greenInk }]}>
          {outcome || 'Completed'}
        </Text>
      </View>
    );
  }
  if (isReturn) {
    return (
      <View style={[styles.chip, { backgroundColor: COLORS.slateSoft }]}>
        <Text style={[styles.chipText, { color: COLORS.slate }]}>
          Return visit
        </Text>
      </View>
    );
  }
  return null;
};

export const ImpBanner: React.FC<{ note?: string; important?: boolean }> = ({
  note,
  important,
}) => {
  if (!note) return null;
  if (important) {
    return (
      <View style={styles.impBanner}>
        <Feather
          name="alert-triangle"
          size={16}
          color={COLORS.amberInk}
          style={{ marginTop: 2 }}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.impTitle}>Important</Text>
          <Text style={styles.impBody}>{note}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.noteBanner}>
      <Text style={styles.noteTitle}>Note from the office</Text>
      <Text style={styles.noteBody}>{note}</Text>
    </View>
  );
};

export const ContactRow: React.FC<{ contact: Contact }> = ({ contact }) => (
  <View style={styles.contactRow}>
    <View style={{ flex: 1 }}>
      <Text style={styles.contactName}>{contact.name}</Text>
      <Text style={styles.contactSub}>
        {contact.kind} contact{contact.role ? `, ${contact.role}` : ''}
      </Text>
    </View>
    {contact.phone ? (
      <TouchableOpacity
        style={styles.callBtn}
        onPress={() => callPhone(contact.phone!)}
      >
        <Feather name="phone" size={13} color={COLORS.limeInk} />
        <Text style={styles.callBtnText}>{contact.phone}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const SubScreenHeader: React.FC<{
  title: string;
  subtitle?: string;
  onBack: () => void;
  onClose?: () => void;
}> = ({ title, subtitle, onBack, onClose }) => (
  <View style={styles.subHeader}>
    <TouchableOpacity style={styles.circleBtn} onPress={onBack}>
      <Feather name="chevron-left" size={20} color={COLORS.head} />
    </TouchableOpacity>
    <View style={{ flex: 1 }}>
      <Text style={styles.subHeaderTitle} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.subHeaderSub} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
    {onClose ? (
      <TouchableOpacity style={styles.circleBtn} onPress={onClose}>
        <Feather name="x" size={18} color={COLORS.head} />
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  impBanner: {
    flexDirection: 'row',
    gap: 9,
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amberLine,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 11,
    marginTop: 8,
  },
  impTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.amberInk,
    marginBottom: 2,
  },
  impBody: {
    fontSize: 13,
    color: COLORS.head,
    lineHeight: 18,
  },
  noteBanner: {
    backgroundColor: '#F7FBF1',
    borderColor: '#3F6E18',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 11,
    marginTop: 8,
  },
  noteTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#3F6E18',
    marginBottom: 2,
  },
  noteBody: {
    fontSize: 13,
    color: COLORS.head,
    lineHeight: 18,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  contactName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.head,
  },
  contactSub: {
    fontSize: 12,
    color: COLORS.muted,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeLine,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  callBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.limeInk,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    marginBottom: 12,
  },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.head,
  },
  subHeaderSub: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 1,
  },
});
