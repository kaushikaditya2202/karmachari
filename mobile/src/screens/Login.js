import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Blob from '../components/Blob';
import Icon from '../components/Icon';
import { C, F, pebble, shadow } from '../theme';

// Step 1: mobile number. Step 2 (when the number is listed under organisations): pick the organisation.
export default function Login({ initial = '', error: initialError = '', onSubmit, orgs = null, onPick, onBack }) {
  const insets = useSafeAreaInsets();
  const [mobile, setMobile] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(null);

  const go = async () => {
    if (!mobile.trim() || busy) return;
    setBusy(true); setError('');
    try { await onSubmit(mobile.trim()); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  const enter = async () => {
    if (!picked || busy) return;
    setBusy(true); setError('');
    try { await onPick(picked); } catch (e) { setError(e.message); setBusy(false); }
  };
  const back = () => { setPicked(null); setOpen(false); setError(''); onBack(); };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
        <View style={[styles.hero, { paddingTop: insets.top + 56 }]}>
          <View style={styles.heroBlob}><Blob size={420} color={C.moss} seed={6} /></View>
          <View style={styles.heroBlob2}><Blob size={260} color={C.forest} seed={13} opacity={0.55} /></View>
          <View style={[styles.logo, pebble(26, 1)]}><Image source={require('../../assets/logo-mark.png')} style={styles.logoImg} resizeMode="contain" /></View>
          <Text style={styles.brand}>KarmaChari</Text>
          <Text style={styles.h1}>Welcome{'\n'}back</Text>
          <Text style={styles.sub}>Mark your day, watch your hours grow.</Text>
        </View>

        {orgs ? (
          <View style={[styles.card, pebble(32, 2), shadow]}>
            <Text style={styles.lbl}>Choose your organisation</Text>
            <Pressable onPress={() => setOpen(o => !o)} android_ripple={{ color: C.sage }} style={[styles.field, styles.select, pebble(20, 3)]}>
              <View style={{ flex: 1 }}>
                {picked ? (
                  <>
                    <Text style={styles.orgName} numberOfLines={1}>{picked.name}</Text>
                    {!!picked.address && <Text style={styles.orgAddr} numberOfLines={1}>{picked.address}</Text>}
                  </>
                ) : <Text style={styles.placeholder}>Select your organisation</Text>}
              </View>
              <View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={26} color={C.forest} /></View>
            </Pressable>
            {open && (
              <View style={[styles.list, pebble(18, 1)]}>
                {orgs.map((o, i) => (
                  <Pressable key={o.name} onPress={() => { setPicked(o); setOpen(false); }} android_ripple={{ color: C.sage }}
                    style={[styles.opt, i > 0 && styles.optLine, picked && picked.name === o.name && { backgroundColor: C.sage }]}>
                    <Text style={styles.optName} numberOfLines={1}>{o.name}</Text>
                    {!!o.address && <Text style={styles.optAddr} numberOfLines={1}>{o.address}</Text>}
                  </Pressable>
                ))}
              </View>
            )}
            <Pressable onPress={enter} disabled={busy || !picked} android_ripple={{ color: 'rgba(255,255,255,.25)' }}
              style={[styles.btn, pebble(26, 0), (busy || !picked) && { opacity: 0.45 }]}>
              {busy ? <ActivityIndicator color={C.cream} /> : <Text style={styles.btnTxt}>Continue</Text>}
            </Pressable>
            <Text style={styles.err}>{error}</Text>
            <Pressable onPress={back} hitSlop={10}><Text style={styles.link}>Use a different number</Text></Pressable>
          </View>
        ) : (
        <View style={[styles.card, pebble(32, 2), shadow]}>
          <Text style={styles.lbl}>Mobile number</Text>
          <View style={[styles.field, pebble(20, 3)]}>
            <TextInput
              value={mobile} onChangeText={setMobile} onSubmitEditing={go}
              keyboardType="phone-pad" placeholder="Enter your number" placeholderTextColor={C.muted}
              style={styles.input} returnKeyType="go" cursorColor={C.moss} selectionColor={C.sageDeep}
            />
          </View>
          <Pressable onPress={go} disabled={busy || !mobile.trim()} android_ripple={{ color: 'rgba(255,255,255,.25)' }}
            style={[styles.btn, pebble(26, 0), (busy || !mobile.trim()) && { opacity: 0.45 }]}>
            {busy ? <ActivityIndicator color={C.cream} /> : <Text style={styles.btnTxt}>Continue</Text>}
          </Pressable>
          <Text style={styles.err}>{error}</Text>
        </View>
        )}
        <Text style={styles.note}>Use the mobile number your admin registered.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 28, paddingBottom: 70, backgroundColor: C.moss, overflow: 'hidden', borderBottomLeftRadius: 70, borderBottomRightRadius: 34 },
  heroBlob: { position: 'absolute', top: -150, right: -170, opacity: 0.35 },
  heroBlob2: { position: 'absolute', bottom: -110, left: -90 },
  logo: { width: 84, height: 84, backgroundColor: '#EDE0C5', alignItems: 'center', justifyContent: 'center', marginBottom: 26 },
  logoImg: { width: 46, height: 62 },
  brand: { fontFamily: F.bodyB, fontSize: 15, letterSpacing: 2, textTransform: 'uppercase', color: C.sage, marginBottom: 10 },
  h1: { fontFamily: F.displayB, fontSize: 42, lineHeight: 46, color: C.cream },
  sub: { fontFamily: F.body, fontSize: 16, color: C.sage, marginTop: 10 },
  card: { marginTop: -36, marginHorizontal: 20, backgroundColor: C.paper, padding: 22, borderWidth: 1, borderColor: C.line },
  lbl: { fontFamily: F.bodyB, color: C.forest, fontSize: 14, marginBottom: 8, marginLeft: 4 },
  field: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.sageDeep, paddingHorizontal: 16 },
  input: { fontFamily: F.bodyM, fontSize: 20, letterSpacing: 1, color: C.ink, paddingVertical: 15 },
  btn: { marginTop: 20, height: 56, backgroundColor: C.forest, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  btnTxt: { fontFamily: F.bodyB, fontSize: 17, color: C.cream },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, minHeight: 66 },
  placeholder: { fontFamily: F.bodyM, fontSize: 18, color: C.muted },
  orgName: { fontFamily: F.bodyB, fontSize: 18, color: C.ink },
  orgAddr: { fontFamily: F.body, fontSize: 14, color: C.muted, marginTop: 1 },
  list: { marginTop: 10, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.sageDeep, overflow: 'hidden' },
  opt: { paddingHorizontal: 14, paddingVertical: 6 },
  optName: { fontFamily: F.bodyB, fontSize: 14, lineHeight: 18, color: C.ink },
  optAddr: { fontFamily: F.body, fontSize: 11, lineHeight: 14, color: C.muted },
  optLine: { borderTopWidth: 1, borderTopColor: C.line },
  link: { fontFamily: F.bodyB, color: C.moss, fontSize: 15, textAlign: 'center', marginTop: 6 },
  err: { fontFamily: F.bodyM, color: C.clay, textAlign: 'center', marginTop: 12, minHeight: 22 },
  note: { fontFamily: F.body, color: C.muted, textAlign: 'center', marginTop: 20, paddingHorizontal: 30 },
});
