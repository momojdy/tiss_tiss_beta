import React, { useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { decode } from 'base64-arraybuffer';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../../lib/supabase';
import { Btn, Divided, ErrBox, Field, Pg, Pill, Row, Skel, errText, q, rpc, useQ, useS, useTheme, uuid } from './BusinessSpaceShared';

const documentTypes = [
  { id: 'business_licence', label: 'Business licence' },
  { id: 'tax_id', label: 'Tax ID' },
  { id: 'owner_id', label: 'Owner ID' },
] as const;

const statuses = {
  pending: 'Pending review', in_review: 'In review', needs_info: 'More information needed',
  approved: 'Approved', rejected: 'Changes required', restricted: 'Restricted',
};
type Application = { id: string; business_id: string | null; business_name: string; status: keyof typeof statuses; review_note: string | null; final_rejection: boolean };
type ApplicationDocument = { document_type: string; storage_path: string; status: 'pending' | 'verified' | 'rejected' | 'missing'; review_note: string | null };

type PanelProps = {
  userId: string;
  business?: { id: string; name: string };
  initialName?: string;
  tick?: number;
  onChange?: () => void;
  onRefreshAccess?: () => Promise<void>;
  onSupport: () => void;
};

export function BusinessApplicationPanel({ userId, business, initialName = '', tick, onChange, onRefreshAccess, onSupport }: PanelProps) {
  const s = useS(), t = useTheme();
  const [name, setName] = useState(initialName.slice(0, 160));
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const actionLock = useRef(false);
  const applicationQuery = useQ(async () => {
    const query = supabase.from('business_applications')
      .select('id,business_id,business_name,status,review_note,final_rejection')
      .eq('user_id', userId).order('created_at', { ascending: false });
    const applications = await q<Application[]>(business ? query.or(`business_id.eq.${business.id},business_id.is.null`) : query.limit(1));
    const application = business ? applications.find(row => row.business_id === business.id) : applications[0];
    const needsBusinessMapping = !!business && !application && applications.some(row => !row.business_id && (
      ['pending', 'in_review', 'needs_info'].includes(row.status) || (row.status === 'rejected' && !row.final_rejection)
    ));
    const documents = application ? await q<ApplicationDocument[]>(supabase.from('business_application_documents')
      .select('document_type,storage_path,status,review_note').eq('application_id', application.id)) : [];
    return { application, needsBusinessMapping, documents };
  }, [userId, business?.id, tick]);

  const run = async (action: () => Promise<unknown>) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setActionError('');
    setBusy(true);
    try {
      await action();
      await applicationQuery.reload();
      onChange?.();
    } catch (error) {
      setActionError(errText(error));
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  };

  const application = applicationQuery.d?.application;
  const documents = applicationQuery.d?.documents ?? [];
  const correctionNeeded = application?.status === 'needs_info' || application?.status === 'rejected';
  const canUpload = !!application && !application.final_rejection && (correctionNeeded || ['pending', 'in_review'].includes(application.status));
  const canResubmit = documentTypes.every(doc => documents.some(row => row.document_type === doc.id && row.storage_path && ['pending', 'verified'].includes(row.status)));
  const upload = (type: typeof documentTypes[number]['id']) => {
    if (!canUpload || !application) return;
    return run(async () => {
      const picked = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], copyToCacheDirectory: true });
      if (picked.canceled) return;
      const file = picked.assets[0];
      if ((file.size ?? 0) > 10 * 1024 * 1024) throw new Error('File must be 10 MB or smaller.');
      const bytes = file.file ? await file.file.arrayBuffer() : decode(await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 }));
      const path = `${application.id}/${type}/${uuid()}-${file.name.replace(/[^\w.-]/g, '_')}`;
      await q(supabase.storage.from('business-application-documents').upload(path, bytes, { contentType: file.mimeType || 'application/pdf' }));
      await rpc('submit_business_application_document', { p_application_id: application.id, p_document_type: type, p_storage_path: path });
    });
  };

  const start = () => run(async () => {
    const result = await rpc<Application>('submit_business_application', business
      ? { p_business_name: business.name, p_business_id: business.id }
      : { p_business_name: name.trim() });
    if (!business && result.business_id) await onRefreshAccess?.();
  });
  const openCatalogue = (applicationId: string) => run(async () => {
    await rpc('open_my_catalogue_workspace', { p_application_id: applicationId });
    await onRefreshAccess?.();
  });
  const refresh = () => run(async () => { await onRefreshAccess?.(); });

  return <View style={[s.cardFlat, { paddingBottom: 12 }]}>
    <Text style={[s.title, { paddingTop: 14 }]}>Business application</Text>
    <Text style={[s.mut, { paddingVertical: 8 }]}>Upload your business licence, tax ID and owner ID for staff review. PDF, JPEG, PNG or WebP, up to 10 MB each.</Text>
    {actionError ? <Text accessibilityRole="alert" style={{ color: t.badFg, marginBottom: 8 }}>{actionError}</Text> : null}
    {applicationQuery.e ? <ErrBox e={applicationQuery.e} retry={applicationQuery.reload} /> : applicationQuery.l && !applicationQuery.d ? <Skel h={110} /> : !application ? (
      <View style={{ paddingVertical: 12, gap: 10 }}>
        {applicationQuery.d?.needsBusinessMapping ? <Text style={s.mut}>An existing application needs to be linked to the correct business workspace before it can continue. Wantiss support can help complete this matching.</Text> : <>
          {business ? <Text style={s.mut}>No application has been created for this business yet.</Text> : <Field label="Business name" accessibilityLabel="Business name" placeholder="Business name" value={name} onChangeText={setName} maxLength={160} editable={!busy} />}
          <Btn label="Start business application" disabled={!business && name.trim().length < 2} busy={busy} onPress={start} />
        </>}
      </View>
    ) : <>
      {!business ? <Text style={s.title}>{application.business_name}</Text> : null}
      <Text style={s.mut} accessibilityLiveRegion="polite">Application status: {application.final_rejection ? 'Declined' : statuses[application.status]}</Text>
      {application.review_note ? <Text style={[s.mut, { paddingTop: 6 }]}>{application.review_note}</Text> : null}
      {!business && !application.business_id && !application.final_rejection && ['pending', 'in_review', 'needs_info'].includes(application.status) ? (
        <Btn label="Open General and Goodies workspace" disabled={busy} onPress={() => openCatalogue(application.id)} />
      ) : null}
      <Divided>{documentTypes.map(doc => {
        const row = documents.find(item => item.document_type === doc.id);
        const status = row?.status ?? 'missing';
        const tone = status === 'verified' ? 'good' : status === 'rejected' ? 'bad' : status === 'pending' ? 'warn' : 'mute';
        return <Row key={doc.id} title={doc.label} sub={row?.review_note || (row?.storage_path ? row.storage_path.split('/').pop() : 'Required before approval')} right={<View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Pill tone={tone}>{status === 'pending' ? 'Under review' : status === 'verified' ? 'Verified' : status === 'rejected' ? 'Replace required' : 'Missing'}</Pill>
          {status !== 'verified' && canUpload ? <Btn small kind="soft" label={row ? 'Replace' : 'Upload'} disabled={busy} onPress={() => upload(doc.id)} /> : null}
        </View>} />;
      })}</Divided>
      {correctionNeeded && !application.final_rejection ? <View style={{ paddingVertical: 12, gap: 8 }}>
        <Text style={s.mut}>Upload or replace the requested documents, then resubmit your application.</Text>
        <Btn label="Resubmit application" disabled={!canResubmit} busy={busy} onPress={() => run(() => rpc('resubmit_business_application', { p_application_id: application.id }))} />
      </View> : null}
      {application.final_rejection || application.status === 'restricted' || (!business && application.status === 'approved') ? <View style={{ paddingVertical: 12, gap: 8 }}>
        <Text style={s.mut}>{application.status === 'approved' ? 'Refresh to open your workspace. Contact support if access is still unavailable.' : 'Contact Wantiss support for help with this application.'}</Text>
        <Btn kind="soft" label="Contact support" onPress={onSupport} />
      </View> : null}
    </>}
    {onRefreshAccess && !applicationQuery.e ? <Btn kind="soft" label="Refresh status" disabled={applicationQuery.l || busy} onPress={refresh} /> : null}
  </View>;
}

export function BusinessSpaceOnboarding({ userId, businessName, onRefreshAccess, onBuyer, onSignOut }: {
  userId: string;
  businessName: string;
  onRefreshAccess: () => Promise<void>;
  onBuyer: () => void;
  onSignOut: () => void;
}) {
  const s = useS();
  const [supportError, setSupportError] = useState(false);
  const contactSupport = () => {
    const email = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@wantiss.com';
    void Linking.openURL(`mailto:${email}?subject=Business%20Space%20application`).catch(() => setSupportError(true));
  };
  return <Pg title="Business Space" onBack={onBuyer} right={<Btn small kind="soft" label="Sign out" onPress={onSignOut} />}>
    <View style={s.card}>
      <Text style={s.title}>Set up your business workspace</Text>
      <Text style={s.mut}>You can post General and Goodies products while we review your business application.</Text>
    </View>
    <BusinessApplicationPanel userId={userId} initialName={businessName} onRefreshAccess={onRefreshAccess} onSupport={contactSupport} />
    {supportError ? <Text style={s.mut}>Email {process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@wantiss.com'} for help.</Text> : null}
  </Pg>;
}
