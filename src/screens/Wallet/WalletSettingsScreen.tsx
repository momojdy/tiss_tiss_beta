import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import {useWalletTheme,walletForeground} from '../../shared/appearance/walletStyles';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  TextInput,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { supabase } from '../../lib/supabase';

const BACKGROUND = '#F5F8F3';
const TEXT = '#1A2517';
const MUTED = '#5F6B5A';
const LINE = '#D3DECB';
const STRIP = '#E6EDE1';
const TINT = '#DCE8D2';

export const COUNTRIES = [
  {
    "code": "AF",
    "name": "Afghanistan",
    "flag": "🇦🇫"
  },
  {
    "code": "AX",
    "name": "Åland Islands",
    "flag": "🇦🇽"
  },
  {
    "code": "AL",
    "name": "Albania",
    "flag": "🇦🇱"
  },
  {
    "code": "DZ",
    "name": "Algeria",
    "flag": "🇩🇿"
  },
  {
    "code": "AS",
    "name": "American Samoa",
    "flag": "🇦🇸"
  },
  {
    "code": "AD",
    "name": "Andorra",
    "flag": "🇦🇩"
  },
  {
    "code": "AO",
    "name": "Angola",
    "flag": "🇦🇴"
  },
  {
    "code": "AI",
    "name": "Anguilla",
    "flag": "🇦🇮"
  },
  {
    "code": "AQ",
    "name": "Antarctica",
    "flag": "🇦🇶"
  },
  {
    "code": "AG",
    "name": "Antigua and Barbuda",
    "flag": "🇦🇬"
  },
  {
    "code": "AR",
    "name": "Argentina",
    "flag": "🇦🇷"
  },
  {
    "code": "AM",
    "name": "Armenia",
    "flag": "🇦🇲"
  },
  {
    "code": "AW",
    "name": "Aruba",
    "flag": "🇦🇼"
  },
  {
    "code": "AU",
    "name": "Australia",
    "flag": "🇦🇺"
  },
  {
    "code": "AT",
    "name": "Austria",
    "flag": "🇦🇹"
  },
  {
    "code": "AZ",
    "name": "Azerbaijan",
    "flag": "🇦🇿"
  },
  {
    "code": "BS",
    "name": "Bahamas",
    "flag": "🇧🇸"
  },
  {
    "code": "BH",
    "name": "Bahrain",
    "flag": "🇧🇭"
  },
  {
    "code": "BD",
    "name": "Bangladesh",
    "flag": "🇧🇩"
  },
  {
    "code": "BB",
    "name": "Barbados",
    "flag": "🇧🇧"
  },
  {
    "code": "BY",
    "name": "Belarus",
    "flag": "🇧🇾"
  },
  {
    "code": "BE",
    "name": "Belgium",
    "flag": "🇧🇪"
  },
  {
    "code": "BZ",
    "name": "Belize",
    "flag": "🇧🇿"
  },
  {
    "code": "BJ",
    "name": "Benin",
    "flag": "🇧🇯"
  },
  {
    "code": "BM",
    "name": "Bermuda",
    "flag": "🇧🇲"
  },
  {
    "code": "BT",
    "name": "Bhutan",
    "flag": "🇧🇹"
  },
  {
    "code": "BO",
    "name": "Bolivia",
    "flag": "🇧🇴"
  },
  {
    "code": "BA",
    "name": "Bosnia and Herzegovina",
    "flag": "🇧🇦"
  },
  {
    "code": "BW",
    "name": "Botswana",
    "flag": "🇧🇼"
  },
  {
    "code": "BV",
    "name": "Bouvet Island",
    "flag": "🇧🇻"
  },
  {
    "code": "BR",
    "name": "Brazil",
    "flag": "🇧🇷"
  },
  {
    "code": "IO",
    "name": "British Indian Ocean Territory",
    "flag": "🇮🇴"
  },
  {
    "code": "VG",
    "name": "British Virgin Islands",
    "flag": "🇻🇬"
  },
  {
    "code": "BN",
    "name": "Brunei",
    "flag": "🇧🇳"
  },
  {
    "code": "BG",
    "name": "Bulgaria",
    "flag": "🇧🇬"
  },
  {
    "code": "BF",
    "name": "Burkina Faso",
    "flag": "🇧🇫"
  },
  {
    "code": "BI",
    "name": "Burundi",
    "flag": "🇧🇮"
  },
  {
    "code": "KH",
    "name": "Cambodia",
    "flag": "🇰🇭"
  },
  {
    "code": "CM",
    "name": "Cameroon",
    "flag": "🇨🇲"
  },
  {
    "code": "CA",
    "name": "Canada",
    "flag": "🇨🇦"
  },
  {
    "code": "CV",
    "name": "Cape Verde",
    "flag": "🇨🇻"
  },
  {
    "code": "BQ",
    "name": "Caribbean Netherlands",
    "flag": "🇧🇶"
  },
  {
    "code": "KY",
    "name": "Cayman Islands",
    "flag": "🇰🇾"
  },
  {
    "code": "CF",
    "name": "Central African Republic",
    "flag": "🇨🇫"
  },
  {
    "code": "TD",
    "name": "Chad",
    "flag": "🇹🇩"
  },
  {
    "code": "CL",
    "name": "Chile",
    "flag": "🇨🇱"
  },
  {
    "code": "CN",
    "name": "China",
    "flag": "🇨🇳"
  },
  {
    "code": "CX",
    "name": "Christmas Island",
    "flag": "🇨🇽"
  },
  {
    "code": "CC",
    "name": "Cocos (Keeling) Islands",
    "flag": "🇨🇨"
  },
  {
    "code": "CO",
    "name": "Colombia",
    "flag": "🇨🇴"
  },
  {
    "code": "KM",
    "name": "Comoros",
    "flag": "🇰🇲"
  },
  {
    "code": "CK",
    "name": "Cook Islands",
    "flag": "🇨🇰"
  },
  {
    "code": "CR",
    "name": "Costa Rica",
    "flag": "🇨🇷"
  },
  {
    "code": "CI",
    "name": "Côte d’Ivoire",
    "flag": "🇨🇮"
  },
  {
    "code": "HR",
    "name": "Croatia",
    "flag": "🇭🇷"
  },
  {
    "code": "CW",
    "name": "Curaçao",
    "flag": "🇨🇼"
  },
  {
    "code": "CY",
    "name": "Cyprus",
    "flag": "🇨🇾"
  },
  {
    "code": "CZ",
    "name": "Czechia",
    "flag": "🇨🇿"
  },
  {
    "code": "DK",
    "name": "Denmark",
    "flag": "🇩🇰"
  },
  {
    "code": "DJ",
    "name": "Djibouti",
    "flag": "🇩🇯"
  },
  {
    "code": "DM",
    "name": "Dominica",
    "flag": "🇩🇲"
  },
  {
    "code": "DO",
    "name": "Dominican Republic",
    "flag": "🇩🇴"
  },
  {
    "code": "CD",
    "name": "DR Congo",
    "flag": "🇨🇩"
  },
  {
    "code": "EC",
    "name": "Ecuador",
    "flag": "🇪🇨"
  },
  {
    "code": "EG",
    "name": "Egypt",
    "flag": "🇪🇬"
  },
  {
    "code": "SV",
    "name": "El Salvador",
    "flag": "🇸🇻"
  },
  {
    "code": "GQ",
    "name": "Equatorial Guinea",
    "flag": "🇬🇶"
  },
  {
    "code": "ER",
    "name": "Eritrea",
    "flag": "🇪🇷"
  },
  {
    "code": "EE",
    "name": "Estonia",
    "flag": "🇪🇪"
  },
  {
    "code": "SZ",
    "name": "Eswatini",
    "flag": "🇸🇿"
  },
  {
    "code": "ET",
    "name": "Ethiopia",
    "flag": "🇪🇹"
  },
  {
    "code": "FK",
    "name": "Falkland Islands",
    "flag": "🇫🇰"
  },
  {
    "code": "FO",
    "name": "Faroe Islands",
    "flag": "🇫🇴"
  },
  {
    "code": "FJ",
    "name": "Fiji",
    "flag": "🇫🇯"
  },
  {
    "code": "FI",
    "name": "Finland",
    "flag": "🇫🇮"
  },
  {
    "code": "FR",
    "name": "France",
    "flag": "🇫🇷"
  },
  {
    "code": "GF",
    "name": "French Guiana",
    "flag": "🇬🇫"
  },
  {
    "code": "PF",
    "name": "French Polynesia",
    "flag": "🇵🇫"
  },
  {
    "code": "TF",
    "name": "French Southern Territories",
    "flag": "🇹🇫"
  },
  {
    "code": "GA",
    "name": "Gabon",
    "flag": "🇬🇦"
  },
  {
    "code": "GM",
    "name": "Gambia",
    "flag": "🇬🇲"
  },
  {
    "code": "GE",
    "name": "Georgia",
    "flag": "🇬🇪"
  },
  {
    "code": "DE",
    "name": "Germany",
    "flag": "🇩🇪"
  },
  {
    "code": "GH",
    "name": "Ghana",
    "flag": "🇬🇭"
  },
  {
    "code": "GI",
    "name": "Gibraltar",
    "flag": "🇬🇮"
  },
  {
    "code": "GR",
    "name": "Greece",
    "flag": "🇬🇷"
  },
  {
    "code": "GL",
    "name": "Greenland",
    "flag": "🇬🇱"
  },
  {
    "code": "GD",
    "name": "Grenada",
    "flag": "🇬🇩"
  },
  {
    "code": "GP",
    "name": "Guadeloupe",
    "flag": "🇬🇵"
  },
  {
    "code": "GU",
    "name": "Guam",
    "flag": "🇬🇺"
  },
  {
    "code": "GT",
    "name": "Guatemala",
    "flag": "🇬🇹"
  },
  {
    "code": "GG",
    "name": "Guernsey",
    "flag": "🇬🇬"
  },
  {
    "code": "GN",
    "name": "Guinea",
    "flag": "🇬🇳"
  },
  {
    "code": "GW",
    "name": "Guinea-Bissau",
    "flag": "🇬🇼"
  },
  {
    "code": "GY",
    "name": "Guyana",
    "flag": "🇬🇾"
  },
  {
    "code": "HT",
    "name": "Haiti",
    "flag": "🇭🇹"
  },
  {
    "code": "HM",
    "name": "Heard Island and McDonald Islands",
    "flag": "🇭🇲"
  },
  {
    "code": "HN",
    "name": "Honduras",
    "flag": "🇭🇳"
  },
  {
    "code": "HK",
    "name": "Hong Kong",
    "flag": "🇭🇰"
  },
  {
    "code": "HU",
    "name": "Hungary",
    "flag": "🇭🇺"
  },
  {
    "code": "IS",
    "name": "Iceland",
    "flag": "🇮🇸"
  },
  {
    "code": "IN",
    "name": "India",
    "flag": "🇮🇳"
  },
  {
    "code": "ID",
    "name": "Indonesia",
    "flag": "🇮🇩"
  },
  {
    "code": "IR",
    "name": "Iran",
    "flag": "🇮🇷"
  },
  {
    "code": "IQ",
    "name": "Iraq",
    "flag": "🇮🇶"
  },
  {
    "code": "IE",
    "name": "Ireland",
    "flag": "🇮🇪"
  },
  {
    "code": "IM",
    "name": "Isle of Man",
    "flag": "🇮🇲"
  },
  {
    "code": "IL",
    "name": "Israel",
    "flag": "🇮🇱"
  },
  {
    "code": "IT",
    "name": "Italy",
    "flag": "🇮🇹"
  },
  {
    "code": "JM",
    "name": "Jamaica",
    "flag": "🇯🇲"
  },
  {
    "code": "JP",
    "name": "Japan",
    "flag": "🇯🇵"
  },
  {
    "code": "JE",
    "name": "Jersey",
    "flag": "🇯🇪"
  },
  {
    "code": "JO",
    "name": "Jordan",
    "flag": "🇯🇴"
  },
  {
    "code": "KZ",
    "name": "Kazakhstan",
    "flag": "🇰🇿"
  },
  {
    "code": "KE",
    "name": "Kenya",
    "flag": "🇰🇪"
  },
  {
    "code": "KI",
    "name": "Kiribati",
    "flag": "🇰🇮"
  },
  {
    "code": "KW",
    "name": "Kuwait",
    "flag": "🇰🇼"
  },
  {
    "code": "KG",
    "name": "Kyrgyzstan",
    "flag": "🇰🇬"
  },
  {
    "code": "LA",
    "name": "Laos",
    "flag": "🇱🇦"
  },
  {
    "code": "LV",
    "name": "Latvia",
    "flag": "🇱🇻"
  },
  {
    "code": "LB",
    "name": "Lebanon",
    "flag": "🇱🇧"
  },
  {
    "code": "LS",
    "name": "Lesotho",
    "flag": "🇱🇸"
  },
  {
    "code": "LR",
    "name": "Liberia",
    "flag": "🇱🇷"
  },
  {
    "code": "LY",
    "name": "Libya",
    "flag": "🇱🇾"
  },
  {
    "code": "LI",
    "name": "Liechtenstein",
    "flag": "🇱🇮"
  },
  {
    "code": "LT",
    "name": "Lithuania",
    "flag": "🇱🇹"
  },
  {
    "code": "LU",
    "name": "Luxembourg",
    "flag": "🇱🇺"
  },
  {
    "code": "MO",
    "name": "Macao",
    "flag": "🇲🇴"
  },
  {
    "code": "MG",
    "name": "Madagascar",
    "flag": "🇲🇬"
  },
  {
    "code": "MW",
    "name": "Malawi",
    "flag": "🇲🇼"
  },
  {
    "code": "MY",
    "name": "Malaysia",
    "flag": "🇲🇾"
  },
  {
    "code": "MV",
    "name": "Maldives",
    "flag": "🇲🇻"
  },
  {
    "code": "ML",
    "name": "Mali",
    "flag": "🇲🇱"
  },
  {
    "code": "MT",
    "name": "Malta",
    "flag": "🇲🇹"
  },
  {
    "code": "MH",
    "name": "Marshall Islands",
    "flag": "🇲🇭"
  },
  {
    "code": "MQ",
    "name": "Martinique",
    "flag": "🇲🇶"
  },
  {
    "code": "MR",
    "name": "Mauritania",
    "flag": "🇲🇷"
  },
  {
    "code": "MU",
    "name": "Mauritius",
    "flag": "🇲🇺"
  },
  {
    "code": "YT",
    "name": "Mayotte",
    "flag": "🇾🇹"
  },
  {
    "code": "MX",
    "name": "Mexico",
    "flag": "🇲🇽"
  },
  {
    "code": "FM",
    "name": "Micronesia",
    "flag": "🇫🇲"
  },
  {
    "code": "MD",
    "name": "Moldova",
    "flag": "🇲🇩"
  },
  {
    "code": "MC",
    "name": "Monaco",
    "flag": "🇲🇨"
  },
  {
    "code": "MN",
    "name": "Mongolia",
    "flag": "🇲🇳"
  },
  {
    "code": "ME",
    "name": "Montenegro",
    "flag": "🇲🇪"
  },
  {
    "code": "MS",
    "name": "Montserrat",
    "flag": "🇲🇸"
  },
  {
    "code": "MA",
    "name": "Morocco",
    "flag": "🇲🇦"
  },
  {
    "code": "MZ",
    "name": "Mozambique",
    "flag": "🇲🇿"
  },
  {
    "code": "MM",
    "name": "Myanmar",
    "flag": "🇲🇲"
  },
  {
    "code": "NA",
    "name": "Namibia",
    "flag": "🇳🇦"
  },
  {
    "code": "NR",
    "name": "Nauru",
    "flag": "🇳🇷"
  },
  {
    "code": "NP",
    "name": "Nepal",
    "flag": "🇳🇵"
  },
  {
    "code": "NL",
    "name": "Netherlands",
    "flag": "🇳🇱"
  },
  {
    "code": "NC",
    "name": "New Caledonia",
    "flag": "🇳🇨"
  },
  {
    "code": "NZ",
    "name": "New Zealand",
    "flag": "🇳🇿"
  },
  {
    "code": "NI",
    "name": "Nicaragua",
    "flag": "🇳🇮"
  },
  {
    "code": "NE",
    "name": "Niger",
    "flag": "🇳🇪"
  },
  {
    "code": "NG",
    "name": "Nigeria",
    "flag": "🇳🇬"
  },
  {
    "code": "NU",
    "name": "Niue",
    "flag": "🇳🇺"
  },
  {
    "code": "NF",
    "name": "Norfolk Island",
    "flag": "🇳🇫"
  },
  {
    "code": "KP",
    "name": "North Korea",
    "flag": "🇰🇵"
  },
  {
    "code": "MK",
    "name": "North Macedonia",
    "flag": "🇲🇰"
  },
  {
    "code": "MP",
    "name": "Northern Mariana Islands",
    "flag": "🇲🇵"
  },
  {
    "code": "NO",
    "name": "Norway",
    "flag": "🇳🇴"
  },
  {
    "code": "OM",
    "name": "Oman",
    "flag": "🇴🇲"
  },
  {
    "code": "PK",
    "name": "Pakistan",
    "flag": "🇵🇰"
  },
  {
    "code": "PW",
    "name": "Palau",
    "flag": "🇵🇼"
  },
  {
    "code": "PS",
    "name": "Palestine",
    "flag": "🇵🇸"
  },
  {
    "code": "PA",
    "name": "Panama",
    "flag": "🇵🇦"
  },
  {
    "code": "PG",
    "name": "Papua New Guinea",
    "flag": "🇵🇬"
  },
  {
    "code": "PY",
    "name": "Paraguay",
    "flag": "🇵🇾"
  },
  {
    "code": "PE",
    "name": "Peru",
    "flag": "🇵🇪"
  },
  {
    "code": "PH",
    "name": "Philippines",
    "flag": "🇵🇭"
  },
  {
    "code": "PN",
    "name": "Pitcairn",
    "flag": "🇵🇳"
  },
  {
    "code": "PL",
    "name": "Poland",
    "flag": "🇵🇱"
  },
  {
    "code": "PT",
    "name": "Portugal",
    "flag": "🇵🇹"
  },
  {
    "code": "PR",
    "name": "Puerto Rico",
    "flag": "🇵🇷"
  },
  {
    "code": "QA",
    "name": "Qatar",
    "flag": "🇶🇦"
  },
  {
    "code": "CG",
    "name": "Republic of the Congo",
    "flag": "🇨🇬"
  },
  {
    "code": "RE",
    "name": "Réunion",
    "flag": "🇷🇪"
  },
  {
    "code": "RO",
    "name": "Romania",
    "flag": "🇷🇴"
  },
  {
    "code": "RU",
    "name": "Russia",
    "flag": "🇷🇺"
  },
  {
    "code": "RW",
    "name": "Rwanda",
    "flag": "🇷🇼"
  },
  {
    "code": "BL",
    "name": "Saint Barthélemy",
    "flag": "🇧🇱"
  },
  {
    "code": "SH",
    "name": "Saint Helena",
    "flag": "🇸🇭"
  },
  {
    "code": "KN",
    "name": "Saint Kitts and Nevis",
    "flag": "🇰🇳"
  },
  {
    "code": "LC",
    "name": "Saint Lucia",
    "flag": "🇱🇨"
  },
  {
    "code": "MF",
    "name": "Saint Martin",
    "flag": "🇲🇫"
  },
  {
    "code": "PM",
    "name": "Saint Pierre and Miquelon",
    "flag": "🇵🇲"
  },
  {
    "code": "VC",
    "name": "Saint Vincent and the Grenadines",
    "flag": "🇻🇨"
  },
  {
    "code": "WS",
    "name": "Samoa",
    "flag": "🇼🇸"
  },
  {
    "code": "SM",
    "name": "San Marino",
    "flag": "🇸🇲"
  },
  {
    "code": "ST",
    "name": "São Tomé and Príncipe",
    "flag": "🇸🇹"
  },
  {
    "code": "SA",
    "name": "Saudi Arabia",
    "flag": "🇸🇦"
  },
  {
    "code": "SN",
    "name": "Senegal",
    "flag": "🇸🇳"
  },
  {
    "code": "RS",
    "name": "Serbia",
    "flag": "🇷🇸"
  },
  {
    "code": "SC",
    "name": "Seychelles",
    "flag": "🇸🇨"
  },
  {
    "code": "SL",
    "name": "Sierra Leone",
    "flag": "🇸🇱"
  },
  {
    "code": "SG",
    "name": "Singapore",
    "flag": "🇸🇬"
  },
  {
    "code": "SX",
    "name": "Sint Maarten",
    "flag": "🇸🇽"
  },
  {
    "code": "SK",
    "name": "Slovakia",
    "flag": "🇸🇰"
  },
  {
    "code": "SI",
    "name": "Slovenia",
    "flag": "🇸🇮"
  },
  {
    "code": "SB",
    "name": "Solomon Islands",
    "flag": "🇸🇧"
  },
  {
    "code": "SO",
    "name": "Somalia",
    "flag": "🇸🇴"
  },
  {
    "code": "ZA",
    "name": "South Africa",
    "flag": "🇿🇦"
  },
  {
    "code": "GS",
    "name": "South Georgia and the South Sandwich Islands",
    "flag": "🇬🇸"
  },
  {
    "code": "KR",
    "name": "South Korea",
    "flag": "🇰🇷"
  },
  {
    "code": "SS",
    "name": "South Sudan",
    "flag": "🇸🇸"
  },
  {
    "code": "ES",
    "name": "Spain",
    "flag": "🇪🇸"
  },
  {
    "code": "LK",
    "name": "Sri Lanka",
    "flag": "🇱🇰"
  },
  {
    "code": "SD",
    "name": "Sudan",
    "flag": "🇸🇩"
  },
  {
    "code": "SR",
    "name": "Suriname",
    "flag": "🇸🇷"
  },
  {
    "code": "SJ",
    "name": "Svalbard and Jan Mayen",
    "flag": "🇸🇯"
  },
  {
    "code": "SE",
    "name": "Sweden",
    "flag": "🇸🇪"
  },
  {
    "code": "CH",
    "name": "Switzerland",
    "flag": "🇨🇭"
  },
  {
    "code": "SY",
    "name": "Syria",
    "flag": "🇸🇾"
  },
  {
    "code": "TW",
    "name": "Taiwan",
    "flag": "🇹🇼"
  },
  {
    "code": "TJ",
    "name": "Tajikistan",
    "flag": "🇹🇯"
  },
  {
    "code": "TZ",
    "name": "Tanzania",
    "flag": "🇹🇿"
  },
  {
    "code": "TH",
    "name": "Thailand",
    "flag": "🇹🇭"
  },
  {
    "code": "TL",
    "name": "Timor-Leste",
    "flag": "🇹🇱"
  },
  {
    "code": "TG",
    "name": "Togo",
    "flag": "🇹🇬"
  },
  {
    "code": "TK",
    "name": "Tokelau",
    "flag": "🇹🇰"
  },
  {
    "code": "TO",
    "name": "Tonga",
    "flag": "🇹🇴"
  },
  {
    "code": "TT",
    "name": "Trinidad and Tobago",
    "flag": "🇹🇹"
  },
  {
    "code": "TN",
    "name": "Tunisia",
    "flag": "🇹🇳"
  },
  {
    "code": "TR",
    "name": "Türkiye",
    "flag": "🇹🇷"
  },
  {
    "code": "TM",
    "name": "Turkmenistan",
    "flag": "🇹🇲"
  },
  {
    "code": "TC",
    "name": "Turks and Caicos Islands",
    "flag": "🇹🇨"
  },
  {
    "code": "TV",
    "name": "Tuvalu",
    "flag": "🇹🇻"
  },
  {
    "code": "UM",
    "name": "U.S. Outlying Islands",
    "flag": "🇺🇲"
  },
  {
    "code": "VI",
    "name": "U.S. Virgin Islands",
    "flag": "🇻🇮"
  },
  {
    "code": "UG",
    "name": "Uganda",
    "flag": "🇺🇬"
  },
  {
    "code": "UA",
    "name": "Ukraine",
    "flag": "🇺🇦"
  },
  {
    "code": "AE",
    "name": "United Arab Emirates",
    "flag": "🇦🇪"
  },
  {
    "code": "GB",
    "name": "United Kingdom",
    "flag": "🇬🇧"
  },
  {
    "code": "US",
    "name": "United States",
    "flag": "🇺🇸"
  },
  {
    "code": "UY",
    "name": "Uruguay",
    "flag": "🇺🇾"
  },
  {
    "code": "UZ",
    "name": "Uzbekistan",
    "flag": "🇺🇿"
  },
  {
    "code": "VU",
    "name": "Vanuatu",
    "flag": "🇻🇺"
  },
  {
    "code": "VA",
    "name": "Vatican City",
    "flag": "🇻🇦"
  },
  {
    "code": "VE",
    "name": "Venezuela",
    "flag": "🇻🇪"
  },
  {
    "code": "VN",
    "name": "Vietnam",
    "flag": "🇻🇳"
  },
  {
    "code": "WF",
    "name": "Wallis and Futuna",
    "flag": "🇼🇫"
  },
  {
    "code": "EH",
    "name": "Western Sahara",
    "flag": "🇪🇭"
  },
  {
    "code": "YE",
    "name": "Yemen",
    "flag": "🇾🇪"
  },
  {
    "code": "ZM",
    "name": "Zambia",
    "flag": "🇿🇲"
  },
  {
    "code": "ZW",
    "name": "Zimbabwe",
    "flag": "🇿🇼"
  },
];

type Props = {
  onBack?: () => void;
  onHomePress?: () => void;
  onNotificationsPress?: () => void;
  onPersonalInfoPress?: () => void;
  onPaymentMethodsPress?: () => void;
  onNotificationsSettingsPress?: () => void;
  onHistoryPress?: () => void;
  onSecurityPress?: () => void;
  onHelpCenterPress?: () => void;
  onPrivacyPress?: () => void;
  onDataRightsPress?: () => void;
  onCreateWalletPress?: () => void;
  onQRPress?: (token?: string) => void;
};

type Profile = { full_name: string | null; email: string | null; avatar_url: string | null };
type Wallet = { id: string; balance: number };

function SettingsGroup({title,children}: {title:string;children:React.ReactNode}) {
  const {styles}=useStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function SettingsRow({icon,label,detail,onPress,right}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  detail?: string;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  const {styles,dark}=useStyles();
  if (!onPress) return null;
  const ink = walletForeground(TEXT,dark);
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={label}>
      <Feather name={icon} size={19} color={ink} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {right}
      <Feather name="chevron-right" size={17} color={walletForeground(MUTED,dark)} />
    </Pressable>
  );
}

export default function WalletSettingsScreen({
  onBack,
  onHomePress,
  onPersonalInfoPress,
  onPaymentMethodsPress,
  onNotificationsPress,
  onNotificationsSettingsPress,
  onHistoryPress,
  onSecurityPress,
  onHelpCenterPress,
  onPrivacyPress,
  onDataRightsPress,
  onCreateWalletPress,
  onQRPress,
}: Props) {
  const {styles,dark}=useStyles();
  const [profile, setProfile] = useState<Profile>({ full_name: null, email: null, avatar_url: null });
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [countryCode, setCountryCode] = useState<string | null>(null);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [walletQrToken, setWalletQrToken] = useState<string | null>(null);
  const [walletQrOpen, setWalletQrOpen] = useState(false);

  const loadData = useCallback(async () => {
    setWalletLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) return;

      const [{ data: profileRow }, { data: walletRow }] = await Promise.all([
        supabase.from('profiles').select('full_name, email, avatar_url').eq('id', user.id).maybeSingle(),
        supabase.from('wallets').select('id, balance').eq('user_id', user.id).maybeSingle(),
      ]);

      setProfile({
        full_name: profileRow?.full_name ?? user.user_metadata?.full_name ?? null,
        email: profileRow?.email ?? user.email ?? null,
        avatar_url: profileRow ? profileRow.avatar_url : user.user_metadata?.avatar_url ?? null,
      });

      setWallet(walletRow ? { id: String(walletRow.id), balance: Number(walletRow.balance ?? 0) } : null);
      if (walletRow?.id) {
        const { data: qrData, error: qrError } = await supabase.rpc('get_my_wallet_receive_qr', { p_wallet_id: String(walletRow.id) });
        if (!qrError && qrData?.token) setWalletQrToken(qrData.token);
      } else setWalletQrToken(null);

      const metadataCountry =
        user.user_metadata?.country_code ??
        user.user_metadata?.nationality_country_code ??
        user.user_metadata?.country ??
        null;
      setCountryCode(typeof metadataCountry === 'string' ? metadataCountry.toUpperCase() : null);
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedCountry = COUNTRIES.find(country => country.code === countryCode);
  const closeCountryPicker = () => {
    setCountryPickerOpen(false);
    setCountrySearch('');
  };

  const changeCountry = async (code: string) => {
    setCountryCode(code);
    closeCountryPicker();
    const { error } = await supabase.auth.updateUser({ data: { country_code: code } });
    if (error) {
      Alert.alert('Country not updated', 'We could not save your country selection.');
      loadData();
    }
  };


  return (
    <View style={styles.page}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />

      <WalletPageHeader title="Wallet settings" onBack={onBack} />
      <View style={styles.strip} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
            ) : profile.full_name ? (
              <Text style={styles.avatarText}>{profile.full_name.trim().slice(0, 2).toUpperCase()}</Text>
            ) : null}
          </View>
          <View style={styles.profileCopy}>
            {profile.full_name ? <Text style={styles.profileName} numberOfLines={1}>{profile.full_name}</Text> : null}
            <Text style={styles.profileEmail} numberOfLines={1}>{profile.email || 'Email not available'}</Text>
          </View>
          <Pressable onPress={() => setWalletQrOpen(true)} accessibilityRole="button" accessibilityLabel="Expand wallet receiving QR" style={styles.qrPreview}>
            {walletQrToken ? <QRCode value={`wantiss://qr?token=${walletQrToken}`} size={48} color="#286337" backgroundColor="#FFFFFF" /> : <MaterialCommunityIcons name="qrcode" size={24} color={walletForeground(TEXT,dark)} />}
          </Pressable>
        </View>

        {!walletLoading && !wallet ? (
          <View style={styles.empty}>
            <Feather name="credit-card" size={28} color={walletForeground(TEXT,dark)} />
            <Text style={styles.emptyTitle}>No Wallet yet</Text>
            {onCreateWalletPress ? <SettingsRow icon="plus" label="Create Wallet" onPress={onCreateWalletPress} /> : null}
          </View>
        ) : null}

        <SettingsGroup title="Account">
          <SettingsRow icon="user" label="Account details" onPress={onPersonalInfoPress} />
          <SettingsRow icon="globe" label="Country or region" detail={selectedCountry?.name}
            right={selectedCountry ? <Text style={styles.flag}>{selectedCountry.flag}</Text> : null} onPress={() => setCountryPickerOpen(true)} />
          <SettingsRow icon="lock" label="Wallet security" onPress={onSecurityPress} />
        </SettingsGroup>
        <SettingsGroup title="Payments">
          <SettingsRow icon="credit-card" label="Payment methods" onPress={onPaymentMethodsPress} />
          <SettingsRow icon="clock" label="Transaction history" onPress={onHistoryPress} />
        </SettingsGroup>
        <SettingsGroup title="Preferences">
          <SettingsRow icon="bell" label="Wallet alerts" onPress={onNotificationsSettingsPress ?? onNotificationsPress} />
        </SettingsGroup>
        {onHelpCenterPress || onPrivacyPress || onDataRightsPress ? (
          <SettingsGroup title="Support">
            <SettingsRow icon="help-circle" label="Help Center" onPress={onHelpCenterPress} />
            <SettingsRow icon="shield" label="Privacy policy" onPress={onPrivacyPress} />
            <SettingsRow icon="file-text" label="Data rights & control" onPress={onDataRightsPress} />
          </SettingsGroup>
        ) : null}
        {onHomePress ? (
          <Pressable accessibilityRole="button" onPress={onHomePress} style={styles.homeLink}>
            <Feather name="home" size={16} color={walletForeground(MUTED,dark)} />
            <Text style={styles.rowDetail}>Wantiss Home</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal transparent animationType="fade" visible={walletQrOpen} onRequestClose={() => setWalletQrOpen(false)}>
        <View style={styles.qrScrim}>
          <View style={styles.qrSheet}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close wallet QR" onPress={() => setWalletQrOpen(false)} style={styles.qrClose}><Feather name="x" size={22} color={walletForeground(TEXT,dark)} /></Pressable>
            <Text style={styles.qrTitle}>Your wallet QR</Text>
            
            <View style={styles.qrLargeFrame}>{walletQrToken ? <QRCode value={`wantiss://qr?token=${walletQrToken}`} size={220} color="#286337" backgroundColor="#FFFFFF" /> : <Text style={styles.qrBody}>Your wallet QR is not available yet.</Text>}</View>
            <Pressable accessibilityRole="button" onPress={() => { setWalletQrOpen(false); onQRPress?.(walletQrToken ?? undefined); }} style={styles.qrMore}><Text style={styles.qrMoreText}>Open Wallet QR</Text><Feather name="arrow-right" size={18} color="#FFFFFF" /></Pressable>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="slide" visible={countryPickerOpen} onRequestClose={closeCountryPicker}>
        <View style={styles.countryScrim}>
          <View accessibilityViewIsModal style={styles.countrySheet}>
            <View style={styles.countryHeader}>
              <Text accessibilityRole="header" style={styles.countryTitle}>Country or region</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close country picker" onPress={closeCountryPicker} style={styles.countryClose}>
                <Feather name="x" size={20} color={walletForeground(TEXT,dark)} />
              </Pressable>
            </View>
            <View style={styles.countrySearchBox}>
              <Feather name="search" size={22} color={walletForeground(MUTED,dark)} />
              <TextInput
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder="Search country"
                placeholderTextColor={walletForeground(MUTED,dark)}
                style={styles.countrySearchInput}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
              />
              {countrySearch.length > 0 && (
                <Pressable accessibilityRole="button" accessibilityLabel="Clear country search" onPress={() => setCountrySearch('')} hitSlop={8}>
                  <Feather name="x" size={20} color={walletForeground(MUTED,dark)} />
                </Pressable>
              )}
            </View>
            <ScrollView
              style={styles.countryList}
              contentContainerStyle={styles.countryListContent}
              showsVerticalScrollIndicator
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
            >
              {COUNTRIES.filter(country => country.name.toLowerCase().includes(countrySearch.trim().toLowerCase())).map(country => (
                <Pressable key={country.code} style={styles.countryOption} onPress={() => changeCountry(country.code)}>
                  <Text style={styles.optionFlag}>{country.flag}</Text>
                  <Text style={styles.countryName}>{country.name}</Text>
                  {country.code === countryCode && <Feather name="check" size={22} color={walletForeground(TEXT,dark)} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles=()=>useWalletTheme(styles);
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BACKGROUND },
  flag: { fontSize: 22, lineHeight: 24, textAlign: 'center' },
  strip: { height: 20, backgroundColor: STRIP },
  content: { paddingHorizontal: 16, paddingBottom: 36, gap: 19 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingVertical: 15 },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: TEXT, fontSize: 24, fontWeight: '500' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 40 },
  profileCopy: { flex: 1, minWidth: 0 },
  qrPreview: { width: 58, height: 58, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center', padding: 4 },
  qrScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'center', alignItems: 'center', padding: 22 },
  qrSheet: { width: '100%', maxWidth: 360, backgroundColor: BACKGROUND, borderRadius: 22, padding: 22, alignItems: 'center' },
  qrClose: { alignSelf: 'flex-end', padding: 4 },
  qrTitle: { color: TEXT, fontSize: 20, fontWeight: '500', marginTop: 4 },
  qrBody: { color: MUTED, fontSize: 13, textAlign: 'center', lineHeight: 19, marginTop: 6 },
  qrLargeFrame: { width: 252, height: 252, borderRadius: 18, backgroundColor: '#FFFFFF', marginTop: 20, alignItems: 'center', justifyContent: 'center', padding: 14 },
  qrMore: { width: '100%', minHeight: 46, borderRadius: 13, backgroundColor: '#438C53', marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  qrMoreText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
  profileName: { color: TEXT, fontSize: 16, fontWeight: '500' },
  profileEmail: { color: MUTED, fontSize: 14, fontFamily: 'Inter_400Regular', marginTop: 4 },
  section: { gap: 7 },
  group: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14 },
  sectionTitle: { color: MUTED, fontSize: 13, fontWeight: '500', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 53, paddingVertical: 9 },
  rowCopy: { flex: 1, gap: 2 },
  rowDetail: { color: MUTED, fontSize: 13, fontWeight: '400' },
  homeLink: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', padding: 10 },
  rowLabel: { color: TEXT, fontSize: 15, fontWeight: '500' },
  empty: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 36, paddingBottom: 4 },
  emptyTitle: { color: TEXT, fontSize: 20, fontWeight: '500', marginBottom: 6 },
  countryScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  countrySheet: { height: '78%', backgroundColor: BACKGROUND, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  countryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  countryTitle: { color: TEXT, fontSize: 17, fontWeight: '500' },
  countryClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  countryList: { flex: 1 },
  countryListContent: { paddingBottom: 16 },
  countrySearchBox: { height: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 10, borderRadius: 12, backgroundColor: TINT },
  countrySearchInput: { flex: 1, marginLeft: 8, paddingVertical: 0, color: TEXT, fontSize: 15, fontFamily: 'Inter_400Regular' },
  countryOption: { minHeight: 54, flexDirection: 'row', alignItems: 'center' },
  optionFlag: { fontSize: 28, width: 44 },
  countryName: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '500' },
});
