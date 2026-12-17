// Native Stripe PaymentSheet is not part of the web runtime. Web must never import it.
import React from 'react';
import {Text,View} from 'react-native';
import type {CardPaymentProps} from './GeneralCardPayment';
export function GeneralCardPayment(_:CardPaymentProps){return <View><Text>General card checkout requires the Wantiss mobile app.</Text></View>;}
