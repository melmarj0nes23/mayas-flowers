export type InquiryFulfillmentOption = 'delivery' | 'pickup';

export const DELIVERY_NOTES_TEMPLATE = [
  'Receiver Name: ',
  'Receiver Address: ',
  'Receiver #: ',
  'Message on the Card: ',
].join('\n');

export const PICKUP_NOTES_TEMPLATE = [
  'Receiver Name: ',
  'Message on the Card: ',
].join('\n');

export function getInquiryNotesTemplate(
  option: InquiryFulfillmentOption
): string {
  return option === 'pickup' ? PICKUP_NOTES_TEMPLATE : DELIVERY_NOTES_TEMPLATE;
}

export function formatInquiryFulfillmentLabel(
  option: InquiryFulfillmentOption
): string {
  return option === 'pickup' ? 'Pickup' : 'Delivery';
}

const TEMPLATE_KEY_REGEX =
  /^(Receiver Name|Receiver Address|Receiver #|Message on the Card):(.*)$/i;

/**
 * Switches between Delivery and Pickup templates while preserving any values
 * the client has already entered into the template fields.
 */
export function switchInquiryNotesTemplate(
  currentValue: string,
  nextOption: InquiryFulfillmentOption
): string {
  const trimmed = currentValue.trim();
  if (!trimmed) {
    return getInquiryNotesTemplate(nextOption);
  }

  const lines = currentValue.split(/\r?\n/);
  const hasAnyTemplateKey = lines.some((line) => TEMPLATE_KEY_REGEX.test(line));
  if (!hasAnyTemplateKey) {
    return currentValue;
  }

  let receiverName = '';
  let receiverAddress = '';
  let receiverPhone = '';
  let cardMessageLines: string[] = [];
  let activeKey:
    | 'receiverName'
    | 'receiverAddress'
    | 'receiverPhone'
    | 'cardMessage'
    | null = null;

  for (const line of lines) {
    const match = line.match(TEMPLATE_KEY_REGEX);
    if (match) {
      const key = match[1].toLowerCase();
      const val = match[2].trimStart();
      if (key === 'receiver name') {
        activeKey = 'receiverName';
        receiverName = val;
      } else if (key === 'receiver address') {
        activeKey = 'receiverAddress';
        receiverAddress = val;
      } else if (key === 'receiver #') {
        activeKey = 'receiverPhone';
        receiverPhone = val;
      } else if (key === 'message on the card') {
        activeKey = 'cardMessage';
        cardMessageLines = val ? [val] : [];
      }
    } else if (activeKey === 'cardMessage') {
      cardMessageLines.push(line);
    } else if (activeKey === 'receiverAddress' && line.trim()) {
      receiverAddress = receiverAddress ? `${receiverAddress} ${line.trim()}` : line.trim();
    }
  }

  const cardMessage = cardMessageLines.join('\n');

  if (nextOption === 'pickup') {
    return [
      `Receiver Name: ${receiverName}`,
      `Message on the Card: ${cardMessage}`,
    ].join('\n');
  }

  return [
    `Receiver Name: ${receiverName}`,
    `Receiver Address: ${receiverAddress}`,
    `Receiver #: ${receiverPhone}`,
    `Message on the Card: ${cardMessage}`,
  ].join('\n');
}

export function buildSubmittedInquiryNotes(
  option: InquiryFulfillmentOption,
  rawNotes: string
): string {
  const label = formatInquiryFulfillmentLabel(option);
  const trimmed = rawNotes.trim();
  if (!trimmed) {
    return `Fulfillment: ${label}`;
  }
  if (/^Fulfillment:/im.test(trimmed)) {
    return trimmed;
  }
  return `Fulfillment: ${label}\n${trimmed}`;
}
