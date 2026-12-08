import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CatalogId, ScanResult } from '../api/scanner';
import { getImage } from '../data/images';
import { scannerChatDraft, scannerGuidance } from '../data/scannerGuidance';
import type { ScanAnswers } from '../data/scannerGuidance';
import { UR_GUIDELINES_SOURCE } from '../data/urGuidelines';
import { colors } from '../theme/colors';

type Props = {
  result: ScanResult;
  photoUri: string | null;
  onSeeMore: (id: CatalogId) => void;
  onBrowseCatalog: () => void;
  onAskChat: (draft: string) => void;
  onScanAgain: () => void;
};

export function ScanResultSheet({ result, photoUri, onSeeMore, onBrowseCatalog, onAskChat, onScanAgain }: Props) {
  const [answers, setAnswers] = useState<ScanAnswers>({});
  const [itemText, setItemText] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const guidance = scannerGuidance(result, answers);
  const { question, catalogId } = guidance;
  const binImage = guidance.image ? getImage(guidance.image) : undefined;
  const condition = answers.clean === 'yes' ? 'Confirmed empty and free of residue' :
    answers.clean === 'no' ? 'Residue remains' : {
      visible: 'Residue visible', none_visible: 'No residue visible', unknown: 'Residue unclear', not_applicable: null,
    }[result.contamination_status];

  return (
    <View style={styles.sheet} accessibilityViewIsModal>
      <View style={styles.handle} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          {photoUri && <Image source={{ uri: photoUri }} contentFit="contain" cachePolicy="none"
            style={styles.photo} accessible accessibilityLabel="Analyzed area" />}
          <Text style={[styles.identity, styles.title]} accessibilityRole="header">{guidance.item ?? result.item_name}</Text>
        </View>
        <View style={styles.guidance} accessibilityLiveRegion="polite">
          {binImage ? <Image source={binImage} style={styles.guideIcon} contentFit="contain" /> :
            <Ionicons name={guidance.destination === 'trash' ? 'trash-outline' :
              guidance.destination === 'special_disposal' ? 'warning-outline' : 'information-circle-outline'} size={26} color={colors.darkGreen} />}
          <View style={styles.identity}>
            <Text style={styles.binTitle} accessibilityRole="header">{guidance.bin ?? 'Clarification needed'}</Text>
            <Text style={styles.body}>{guidance.summary}</Text>
            {guidance.warning && <Text style={styles.body}>{guidance.warning}</Text>}
            {guidance.image?.endsWith('-bin') && <Text style={styles.body}>Match the posted bin label on campus.</Text>}
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.material}>{guidance.material ?? result.primary_material}{condition ? ' · ' + condition : ''}</Text>
          {showDetails && (
            <View style={styles.section}>
              {result.uncertainty_reason && <Text style={styles.body}>{result.uncertainty_reason}</Text>}
              {result.additional_materials.length > 0 && <Text style={styles.body}>Other materials: {result.additional_materials.join(', ')}</Text>}
              {result.visible_observations.map((observation) => <Text key={observation} style={styles.body}>{observation}</Text>)}
            </View>
          )}
          {(result.uncertainty_reason || result.visible_observations.length > 0 || result.additional_materials.length > 0) && (
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showDetails }} style={styles.source}
              onPress={() => setShowDetails(!showDetails)}>
              <Text style={styles.link}>{showDetails ? 'Hide photo observations' : 'Show photo observations'}</Text>
            </Pressable>
          )}
        </View>
        {question && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{question.prompt}</Text>
            {(question.type === 'yes_no' || question.type === 'multiple_choice') && (
              <View style={styles.answers}>
                {question.options.map(({ value, label }) => (
                  <Pressable key={value} accessibilityRole="button" accessibilityLabel={question.prompt + ' ' + label}
                    style={styles.secondary} onPress={() => setAnswers((last) => ({ ...last, [question.id]: value }))}>
                    <Text style={styles.buttonText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {question.type === 'free_text' && (
              <>
                <TextInput accessibilityLabel={question.prompt} value={itemText} onChangeText={setItemText}
                  style={styles.input} maxLength={80} placeholder="e.g. glass food jar" placeholderTextColor={colors.darkGreen}
                  returnKeyType="done" onSubmitEditing={() => {
                    if (itemText.trim()) setAnswers((last) => ({ ...last, item: itemText.trim() }));
                  }} />
                <Pressable accessibilityRole="button" disabled={!itemText.trim()} accessibilityState={{ disabled: !itemText.trim() }}
                  style={[styles.secondary, !itemText.trim() && styles.disabled]}
                  onPress={() => setAnswers((last) => ({ ...last, item: itemText.trim() }))}>
                  <Text style={styles.buttonText}>Check item</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
        {Object.keys(answers).length > 0 && (
          <Pressable accessibilityRole="button" style={styles.source} onPress={() => setAnswers({})}>
            <Text style={styles.link}>Change answers</Text>
          </Pressable>
        )}
        <View style={styles.answers}>
          <Pressable accessibilityRole="button" style={styles.secondary}
            onPress={() => catalogId ? onSeeMore(catalogId) : onBrowseCatalog()}>
            <Text style={styles.buttonText}>{catalogId ? 'See More' : 'Browse Catalog'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => onAskChat(scannerChatDraft(result, answers))}>
            <Ionicons name="chatbubble-outline" color={colors.darkGreen} size={18} />
            <Text style={styles.buttonText}>Ask Chatbot</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="link" style={styles.source}
          onPress={() => void Linking.openURL(UR_GUIDELINES_SOURCE).catch(() => setLinkFailed(true))}>
          <Text style={styles.link}>University recycling guide</Text>
        </Pressable>
        {linkFailed && <Text style={styles.body}>The guide could not be opened.</Text>}
      </ScrollView>
      <View style={styles.bottom}>
        <Pressable accessibilityRole="button" style={styles.primary}
          accessibilityHint={question?.type === 'retake' ? question.prompt : undefined} onPress={onScanAgain}>
          <Ionicons name="camera-outline" size={20} color={colors.background} />
          <Text style={[styles.buttonText, styles.lightText]}>Scan Again</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '94%', width: '100%', maxWidth: 560, alignSelf: 'center', overflow: 'hidden' },
  handle: { width: 34, height: 4, backgroundColor: colors.accent, borderRadius: 2, alignSelf: 'center', marginTop: 9 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: 18, gap: 12 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.card },
  identity: { flex: 1, gap: 5 },
  title: { color: colors.darkGreen, fontWeight: '800', fontSize: 24, textTransform: 'capitalize' },
  binTitle: { color: colors.darkGreen, fontWeight: '800', fontSize: 21 },
  material: { color: colors.darkGreen, fontSize: 15 },
  body: { fontSize: 14, color: colors.darkGreen, lineHeight: 21 },
  section: { gap: 6 },
  sectionTitle: { fontSize: 16, color: colors.darkGreen, fontWeight: '700' },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.green, borderRadius: 12, paddingHorizontal: 10, color: colors.darkGreen },
  disabled: { opacity: 0.5 },
  guidance: { backgroundColor: colors.card, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 12 },
  guideIcon: { width: 60, height: 70, borderRadius: 8 },
  source: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.darkGreen, textDecorationLine: 'underline', fontWeight: '600', fontSize: 14 },
  secondary: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.green, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6, flexGrow: 1 },
  bottom: { padding: 12, paddingHorizontal: 18, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.accent },
  primary: { minHeight: 46, borderRadius: 18, backgroundColor: colors.darkGreen, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, padding: 8 },
  buttonText: { color: colors.darkGreen, fontWeight: '700', fontSize: 14 },
  lightText: { color: colors.background },
});

