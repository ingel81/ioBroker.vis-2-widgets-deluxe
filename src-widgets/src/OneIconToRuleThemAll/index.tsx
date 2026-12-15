import type React from 'react';
import ReactDOM from 'react-dom';
import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetProps } from '@iobroker/types-vis-2';
import { Dialog, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material';
import { Close, Window as WindowIcon } from '@mui/icons-material';
import { Icon } from '../components';

import Generic from '../Generic';
import {
    FlexMode,
    IconPosition,
    ClickAction,
    type OneIconToRuleThemAllRxData,
    type OneIconToRuleThemAllState,
    type TextAlign,
} from './types';
import { HeatingModeLogic } from './modes/HeatingMode';
import { DimmerModeLogic } from './modes/DimmerMode';
import { SwitchModeLogic } from './modes/SwitchMode';
import { WindowShutterModeLogic } from './modes/WindowShutterMode';
import { NumericDisplayModeLogic } from './modes/NumericDisplayMode';
import { StringDisplayModeLogic } from './modes/StringDisplayMode';
import { NavigationModeLogic } from './modes/NavigationMode';
import { HeatingDialog } from './components/HeatingDialog';
import { DimmerDialog } from './components/DimmerDialog';
import { WindowShutterDialog } from './components/WindowShutterDialog';
import { IconWithStatus } from './components/IconWithStatus';
import { HorizontalDisplay } from './components/HorizontalDisplay';
import { VerticalDisplay } from './components/VerticalDisplay';
import { ToggleSwitchDisplay } from './components/ToggleSwitchDisplay';
import { WindowShutterIcon } from './components/WindowShutterIcon';
import { CardWrapper } from './components/CardWrapper';
import { getWidgetInfo } from './config/widgetInfo';
import translations from '../translations';

class OneIconToRuleThemAll extends Generic<OneIconToRuleThemAllRxData, OneIconToRuleThemAllState> {
    // Mode logic instances
    private heatingMode!: HeatingModeLogic;
    private dimmerMode!: DimmerModeLogic;
    private switchMode!: SwitchModeLogic;
    private windowShutterMode!: WindowShutterModeLogic;
    private numericDisplayMode!: NumericDisplayModeLogic;
    private stringDisplayMode!: StringDisplayModeLogic;
    private navigationMode!: NavigationModeLogic;

    constructor(props: VisRxWidgetProps) {
        super(props);
        this.state = {
            ...this.state,
            dialog: false,
            oidName: null,
            heating: {
                setpointValue: null,
                valveValue: null,
                currentMode: null,
            },
            dimmer: {
                localValue: 0,
                isChanging: false,
            },
            switch: {
                isOn: false,
            },
            windowShutter: {
                shutterPosition: null,
                paneStates: [],
                hasOpenPanes: false,
                hasTiltedPanes: false,
            },
            numericDisplay: {
                rawValue: null,
                value: null,
                formattedValue: '--',
                currentColor: '',
            },
            stringDisplay: {
                value: null,
                formattedValue: '--',
            },
            navigation: {
                isOnTargetView: false,
            },
        };

        this.initializeModes();
    }

    // ========================================
    // INITIALIZATION
    // ========================================

    /**
     * Build pane configs from rxData
     */
    private buildPaneConfigs(): {
        paneCount: number;
        paneConfigs: Array<{
            openOid?: string;
            tiltOid?: string;
            sensorMode: 'twoOids' | 'oneOid' | 'oneOidWithTilt';
            hingeType: 'left' | 'right' | 'top';
            ratio: number;
        }>;
    } {
        const paneCount = this.state.rxData.windowPaneCount || 1;
        const paneConfigs = [];

        for (let i = 1; i <= paneCount; i++) {
            // Important: Fields from indexFrom/indexTo groups are named: {fieldName}{index}
            // NOT {groupName}{index}_{fieldName}
            const ratio = (this.state.rxData[`ratio${i}`] as number) ?? 1;
            paneConfigs.push({
                openOid: this.state.rxData[`openOid${i}`] as string | undefined,
                tiltOid: this.state.rxData[`tiltOid${i}`] as string | undefined,
                sensorMode:
                    (this.state.rxData[`sensorMode${i}`] as 'twoOids' | 'oneOid' | 'oneOidWithTilt') || 'oneOid',
                hingeType: (this.state.rxData[`hingeType${i}`] as 'left' | 'right' | 'top') || 'left',
                ratio,
            });
        }
        return { paneCount, paneConfigs };
    }

    private initializeModes(): void {
        this.heatingMode = new HeatingModeLogic(
            {
                setpointShiftOid: this.state.rxData.heatingSetpointShiftOid,
                setpointIncreaseValue: this.state.rxData.heatingSetpointIncreaseValue,
                setpointDecreaseValue: this.state.rxData.heatingSetpointDecreaseValue,
                valvePositionOid: this.state.rxData.heatingValvePositionOid,
                setpointOid: this.state.rxData.heatingSetpointOid,
                modeStatusOid: this.state.rxData.heatingModeStatusOid,
                modeControlOid: this.state.rxData.heatingModeControlOid,
                modesConfig: this.state.rxData.heatingModesConfig,
                showUnits: this.state.rxData.heatingShowUnits,
            },
            this.props.context.socket,
            updates => this.setState({ heating: { ...this.state.heating, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        this.dimmerMode = new DimmerModeLogic(
            {
                controlOid: this.state.rxData.controlOid,
                minValue: this.state.rxData.dimmerMinValue,
                maxValue: this.state.rxData.dimmerMaxValue,
                step: this.state.rxData.dimmerStep,
            },
            this.props.context.socket,
            updates => this.setState({ dimmer: { ...this.state.dimmer, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        this.switchMode = new SwitchModeLogic(
            {
                controlOid: this.state.rxData.controlOid,
                onValue: this.state.rxData.switchOnValue,
                offValue: this.state.rxData.switchOffValue,
            },
            this.props.context.socket,
            updates => this.setState({ switch: { ...this.state.switch, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        const { paneCount, paneConfigs } = this.buildPaneConfigs();

        this.windowShutterMode = new WindowShutterModeLogic(
            {
                shutterPositionOid: this.state.rxData.shutterPositionOid,
                shutterUpOid: this.state.rxData.shutterUpOid,
                shutterDownOid: this.state.rxData.shutterDownOid,
                shutterStopOid: this.state.rxData.shutterStopOid,
                shutterInvert: this.state.rxData.shutterInvert,
                shutterMin: this.state.rxData.shutterMin,
                shutterMax: this.state.rxData.shutterMax,
                shutterUpValue: this.state.rxData.shutterUpValue,
                shutterDownValue: this.state.rxData.shutterDownValue,
                shutterStopValue: this.state.rxData.shutterStopValue,
                windowPaneCount: paneCount,
                paneConfigs,
            },
            this.props.context.socket,
            updates => this.setState({ windowShutter: { ...this.state.windowShutter, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        // NumericDisplayMode
        this.numericDisplayMode = new NumericDisplayModeLogic(
            {
                valueOid: this.state.rxData.numericDisplayValueOid,
                decimals: this.state.rxData.numericDisplayDecimals ?? 0,
                decimalMode: this.state.rxData.numericDisplayDecimalMode,
                decimalSeparator: this.state.rxData.numericDisplayDecimalSeparator,
                thousandSeparator: this.state.rxData.numericDisplayThousandSeparator,
                unit: this.state.rxData.numericDisplayUnit,
                prefix: this.state.rxData.numericDisplayPrefix,
                suffix: this.state.rxData.numericDisplaySuffix,
                useColorThresholds: this.state.rxData.numericDisplayUseColorThresholds ?? false,
                thresholdLow: this.state.rxData.numericDisplayThresholdLow,
                thresholdHigh: this.state.rxData.numericDisplayThresholdHigh,
                colorLow: this.state.rxData.numericDisplayColorLow,
                colorMedium: this.state.rxData.numericDisplayColorMedium,
                colorHigh: this.state.rxData.numericDisplayColorHigh,
                valueMapping: this.state.rxData.numericDisplayValueMapping,
                formula: this.state.rxData.numericDisplayFormula,
            },
            this.props.context.socket,
            updates => this.setState({ numericDisplay: { ...this.state.numericDisplay, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        // StringDisplayMode
        this.stringDisplayMode = new StringDisplayModeLogic(
            {
                valueOid: this.state.rxData.stringDisplayValueOid,
                maxLength: this.state.rxData.stringDisplayMaxLength ?? 50,
                ellipsis: this.state.rxData.stringDisplayEllipsis ?? true,
                textTransform: this.state.rxData.stringDisplayTextTransform,
                prefix: this.state.rxData.stringDisplayPrefix,
                suffix: this.state.rxData.stringDisplaySuffix,
                valueMapping: this.state.rxData.stringDisplayValueMapping,
            },
            this.props.context.socket,
            updates => this.setState({ stringDisplay: { ...this.state.stringDisplay, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );

        // NavigationMode
        this.navigationMode = new NavigationModeLogic(
            {
                targetView: this.state.rxData.navigationTargetView,
            },
            this.props.context.socket,
            updates => this.setState({ navigation: { ...this.state.navigation, ...updates } }),
            (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
        );
    }

    // ========================================
    // WIDGET INFO
    // ========================================

    static getWidgetInfo(): RxWidgetInfo {
        return getWidgetInfo();
    }

    getWidgetInfo(): RxWidgetInfo {
        return OneIconToRuleThemAll.getWidgetInfo();
    }

    // ========================================
    // LIFECYCLE
    // ========================================

    async componentDidMount(): Promise<void> {
        super.componentDidMount();

        // Initialize mode-specific logic
        switch (this.state.rxData.mode) {
            case FlexMode.HEATING_KNX:
                await this.heatingMode.initialize();
                break;

            case FlexMode.DIMMER_DIALOG:
                await this.dimmerMode.initialize();
                break;

            case FlexMode.SWITCH:
                await this.switchMode.initialize();
                break;

            case FlexMode.WINDOW_SHUTTER:
                await this.windowShutterMode.initialize();
                break;

            case FlexMode.NUMERIC_DISPLAY:
                await this.numericDisplayMode.initialize();
                break;

            case FlexMode.STRING_DISPLAY:
                await this.stringDisplayMode.initialize();
                break;

            case FlexMode.NAVIGATION:
                await this.navigationMode.initialize();
                this.navigationMode.updateActiveView(this.props.context.activeView);
                break;
        }

        // Fetch OID name for dialog title
        await this.fetchOidName();
    }

    componentDidUpdate(prevProps: VisRxWidgetProps, prevState: OneIconToRuleThemAllState): void {
        // Handle mode-specific state updates
        switch (this.state.rxData.mode) {
            case FlexMode.HEATING_KNX:
                if (this.state.rxData.heatingSetpointOid) {
                    const setpointValue = this.getPropertyValue('heatingSetpointOid');
                    if (setpointValue !== null && setpointValue !== undefined) {
                        const numValue = Number(setpointValue);
                        if (numValue !== this.state.heating.setpointValue) {
                            this.setState({ heating: { ...this.state.heating, setpointValue: numValue } });
                        }
                    }
                }
                if (this.state.rxData.heatingValvePositionOid) {
                    const valveValue = this.getPropertyValue('heatingValvePositionOid');
                    if (valveValue !== null && valveValue !== undefined) {
                        const numValue = Number(valveValue);
                        if (numValue !== this.state.heating.valveValue) {
                            this.setState({ heating: { ...this.state.heating, valveValue: numValue } });
                        }
                    }
                }
                if (this.state.rxData.heatingModeStatusOid) {
                    const modeValue = this.getPropertyValue('heatingModeStatusOid');
                    if (modeValue !== null && modeValue !== undefined) {
                        const numValue = Number(modeValue);
                        if (numValue !== this.state.heating.currentMode) {
                            this.setState({ heating: { ...this.state.heating, currentMode: numValue } });
                        }
                    }
                }

                // Config change -> Reinitialize
                {
                    const prevRxDataHeating = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                    const heatingConfigChanged =
                        this.state.rxData.heatingSetpointShiftOid !== prevRxDataHeating.heatingSetpointShiftOid ||
                        this.state.rxData.heatingSetpointIncreaseValue !==
                            prevRxDataHeating.heatingSetpointIncreaseValue ||
                        this.state.rxData.heatingSetpointDecreaseValue !==
                            prevRxDataHeating.heatingSetpointDecreaseValue ||
                        this.state.rxData.heatingValvePositionOid !== prevRxDataHeating.heatingValvePositionOid ||
                        this.state.rxData.heatingSetpointOid !== prevRxDataHeating.heatingSetpointOid ||
                        this.state.rxData.heatingModeStatusOid !== prevRxDataHeating.heatingModeStatusOid ||
                        this.state.rxData.heatingModeControlOid !== prevRxDataHeating.heatingModeControlOid ||
                        this.state.rxData.heatingShowUnits !== prevRxDataHeating.heatingShowUnits ||
                        this.state.rxData.heatingModeControlType !== prevRxDataHeating.heatingModeControlType ||
                        this.state.rxData.heatingModesConfig !== prevRxDataHeating.heatingModesConfig;

                    if (heatingConfigChanged) {
                        this.initializeModes();
                        void this.heatingMode.initialize();
                    }
                }
                break;

            case FlexMode.DIMMER_DIALOG:
                if (this.state.rxData.controlOid && !this.state.dimmer.isChanging) {
                    const value = this.getPropertyValue('controlOid');
                    if (value !== null && value !== undefined) {
                        const numValue = Number(value) || 0;
                        if (numValue !== this.state.dimmer.localValue) {
                            this.setState({ dimmer: { ...this.state.dimmer, localValue: numValue } });
                        }
                    }
                }

                // Config change -> Reinitialize
                {
                    const prevRxDataDimmer = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                    const dimmerConfigChanged =
                        this.state.rxData.controlOid !== prevRxDataDimmer.controlOid ||
                        this.state.rxData.dimmerMinValue !== prevRxDataDimmer.dimmerMinValue ||
                        this.state.rxData.dimmerMaxValue !== prevRxDataDimmer.dimmerMaxValue ||
                        this.state.rxData.dimmerStep !== prevRxDataDimmer.dimmerStep ||
                        this.state.rxData.dimmerShowQuickButtons !== prevRxDataDimmer.dimmerShowQuickButtons ||
                        this.state.rxData.showPercentage !== prevRxDataDimmer.showPercentage;

                    if (dimmerConfigChanged) {
                        this.initializeModes();
                        void this.dimmerMode.initialize();
                    }
                }
                break;

            case FlexMode.SWITCH:
                if (this.state.rxData.controlOid) {
                    const value = this.getPropertyValue('controlOid');
                    const isOn = this.switchMode['checkIsOn'](value);
                    if (isOn !== this.state.switch.isOn) {
                        this.setState({ switch: { ...this.state.switch, isOn } });
                    }
                }

                // Config change -> Reinitialize
                {
                    const prevRxDataSwitch = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                    const switchConfigChanged =
                        this.state.rxData.controlOid !== prevRxDataSwitch.controlOid ||
                        this.state.rxData.switchOnValue !== prevRxDataSwitch.switchOnValue ||
                        this.state.rxData.switchOffValue !== prevRxDataSwitch.switchOffValue ||
                        this.state.rxData.showStatusText !== prevRxDataSwitch.showStatusText ||
                        this.state.rxData.statusOnText !== prevRxDataSwitch.statusOnText ||
                        this.state.rxData.statusOffText !== prevRxDataSwitch.statusOffText ||
                        this.state.rxData.statusFontSize !== prevRxDataSwitch.statusFontSize;

                    if (switchConfigChanged) {
                        this.initializeModes();
                        void this.switchMode.initialize();
                    }
                }
                break;

            case FlexMode.WINDOW_SHUTTER: {
                // Check if window shutter configuration changed
                const prevRxData = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                const configChanged =
                    this.state.rxData.windowPaneCount !== prevRxData.windowPaneCount ||
                    this.state.rxData.shutterPositionOid !== prevRxData.shutterPositionOid ||
                    this.state.rxData.shutterUpOid !== prevRxData.shutterUpOid ||
                    this.state.rxData.shutterDownOid !== prevRxData.shutterDownOid ||
                    this.state.rxData.shutterStopOid !== prevRxData.shutterStopOid ||
                    this.state.rxData.shutterInvert !== prevRxData.shutterInvert ||
                    this.state.rxData.shutterMin !== prevRxData.shutterMin ||
                    this.state.rxData.shutterMax !== prevRxData.shutterMax ||
                    this.state.rxData.shutterUpValue !== prevRxData.shutterUpValue ||
                    this.state.rxData.shutterDownValue !== prevRxData.shutterDownValue ||
                    this.state.rxData.shutterStopValue !== prevRxData.shutterStopValue ||
                    // Colors
                    this.state.rxData.windowFrameColor !== prevRxData.windowFrameColor ||
                    this.state.rxData.windowPaneFrameColor !== prevRxData.windowPaneFrameColor ||
                    this.state.rxData.windowGlassColor !== prevRxData.windowGlassColor ||
                    this.state.rxData.windowHandleColor !== prevRxData.windowHandleColor ||
                    this.state.rxData.windowPaneClosedColor !== prevRxData.windowPaneClosedColor ||
                    this.state.rxData.windowPaneOpenColor !== prevRxData.windowPaneOpenColor ||
                    this.state.rxData.windowPaneTiltColor !== prevRxData.windowPaneTiltColor ||
                    this.state.rxData.windowShutterColor !== prevRxData.windowShutterColor ||
                    this.state.rxData.windowShutterShadowColor !== prevRxData.windowShutterShadowColor ||
                    this.state.rxData.windowBackgroundColorClosed !== prevRxData.windowBackgroundColorClosed ||
                    this.state.rxData.windowBackgroundColorActive !== prevRxData.windowBackgroundColorActive ||
                    this.state.rxData.windowHoverColor !== prevRxData.windowHoverColor;

                // Check if any pane config changed
                let paneConfigChanged = false;
                if (!configChanged) {
                    const paneCount = this.state.rxData.windowPaneCount || 1;
                    for (let i = 1; i <= paneCount; i++) {
                        const ratioChanged = this.state.rxData[`ratio${i}`] !== prevRxData[`ratio${i}`];
                        if (
                            this.state.rxData[`openOid${i}`] !== prevRxData[`openOid${i}`] ||
                            this.state.rxData[`tiltOid${i}`] !== prevRxData[`tiltOid${i}`] ||
                            this.state.rxData[`sensorMode${i}`] !== prevRxData[`sensorMode${i}`] ||
                            this.state.rxData[`hingeType${i}`] !== prevRxData[`hingeType${i}`] ||
                            ratioChanged
                        ) {
                            paneConfigChanged = true;
                            break;
                        }
                    }
                }

                // Reinitialize window shutter mode if config changed
                if (configChanged || paneConfigChanged) {
                    const { paneCount, paneConfigs } = this.buildPaneConfigs();
                    this.windowShutterMode = new WindowShutterModeLogic(
                        {
                            shutterPositionOid: this.state.rxData.shutterPositionOid,
                            shutterUpOid: this.state.rxData.shutterUpOid,
                            shutterDownOid: this.state.rxData.shutterDownOid,
                            shutterStopOid: this.state.rxData.shutterStopOid,
                            shutterInvert: this.state.rxData.shutterInvert,
                            shutterMin: this.state.rxData.shutterMin,
                            shutterMax: this.state.rxData.shutterMax,
                            shutterUpValue: this.state.rxData.shutterUpValue,
                            shutterDownValue: this.state.rxData.shutterDownValue,
                            shutterStopValue: this.state.rxData.shutterStopValue,
                            windowPaneCount: paneCount,
                            paneConfigs,
                        },
                        this.props.context.socket,
                        updates => {
                            this.setState({ windowShutter: { ...this.state.windowShutter, ...updates } });
                        },
                        (oid, value) => this.props.context.setValue(oid, value as string | number | boolean | null),
                    );
                    // Re-initialize to load new values from ioBroker
                    void this.windowShutterMode.initialize().then(() => {
                        // Force paneStates recalculation even in edit mode (no OIDs)
                        const paneStates = paneConfigs.map(config => ({
                            state: 'closed' as const,
                            ratio: config.ratio,
                            hinge: config.hingeType,
                        }));
                        this.setState({
                            windowShutter: {
                                ...this.state.windowShutter,
                                paneStates,
                            },
                        });
                    });
                } else {
                    // No config change - check for OID value changes
                    // 1. Check shutter position
                    if (this.state.rxData.shutterPositionOid) {
                        const positionValue = this.getPropertyValue('shutterPositionOid');
                        if (positionValue !== null && positionValue !== undefined) {
                            const numValue = Number(positionValue);
                            // Normalize using shutterMin/Max/Invert
                            const min = this.state.rxData.shutterMin ?? 0;
                            const max = this.state.rxData.shutterMax ?? 100;
                            let normalized = ((numValue - min) / (max - min)) * 100;
                            if (this.state.rxData.shutterInvert) {
                                normalized = 100 - normalized;
                            }
                            normalized = Math.max(0, Math.min(100, normalized));

                            if (normalized !== this.state.windowShutter.shutterPosition) {
                                this.setState({
                                    windowShutter: { ...this.state.windowShutter, shutterPosition: normalized },
                                });
                            }
                        }
                    }

                    // 2. Check pane states (open/tilt sensors)
                    const paneCount = this.state.rxData.windowPaneCount || 1;
                    let anyPaneStateChanged = false;
                    const newPaneStates = [];

                    for (let i = 1; i <= paneCount; i++) {
                        const openOidKey = `openOid${i}`;
                        const tiltOidKey = `tiltOid${i}`;
                        const sensorMode =
                            (this.state.rxData[`sensorMode${i}`] as 'twoOids' | 'oneOid' | 'oneOidWithTilt') ||
                            'oneOid';
                        const hingeType = (this.state.rxData[`hingeType${i}`] as 'left' | 'right' | 'top') || 'left';
                        const ratio = (this.state.rxData[`ratio${i}`] as number) ?? 1;

                        let state: 'closed' | 'open' | 'tilt' = 'closed';

                        if (sensorMode === 'twoOids') {
                            // Two separate OIDs for open and tilt
                            const openValue = this.state.rxData[openOidKey] ? this.getPropertyValue(openOidKey) : false;
                            const tiltValue = this.state.rxData[tiltOidKey] ? this.getPropertyValue(tiltOidKey) : false;

                            if (this.toBool(openValue)) {
                                state = 'open';
                            } else if (this.toBool(tiltValue)) {
                                state = 'tilt';
                            }
                        } else if (sensorMode === 'oneOidWithTilt') {
                            // One OID with numeric values: 0=closed, 1=tilted, 2=open
                            const value = this.state.rxData[openOidKey] ? this.getPropertyValue(openOidKey) : 0;
                            const numValue = Number(value);

                            if (numValue >= 2) {
                                state = 'open';
                            } else if (numValue >= 1) {
                                state = 'tilt';
                            }
                        } else {
                            // One OID binary: 0=closed, 1=open
                            const value = this.state.rxData[openOidKey] ? this.getPropertyValue(openOidKey) : false;
                            state = this.toBool(value) ? 'open' : 'closed';
                        }

                        newPaneStates.push({ state, ratio, hinge: hingeType });

                        // Check if this pane's state changed
                        const oldState = this.state.windowShutter.paneStates?.[i - 1];
                        if (!oldState || oldState.state !== state) {
                            anyPaneStateChanged = true;
                        }
                    }

                    if (anyPaneStateChanged) {
                        const hasOpenPanes = newPaneStates.some(p => p.state === 'open');
                        const hasTiltedPanes = newPaneStates.some(p => p.state === 'tilt');

                        this.setState({
                            windowShutter: {
                                ...this.state.windowShutter,
                                paneStates: newPaneStates,
                                hasOpenPanes,
                                hasTiltedPanes,
                            },
                        });
                    }
                }
                break;
            }

            case FlexMode.NUMERIC_DISPLAY: {
                // Config change -> Reinitialize (check FIRST to avoid double updates)
                const prevRxDataNumeric = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                const numericConfigChanged =
                    this.state.rxData.numericDisplayValueOid !== prevRxDataNumeric.numericDisplayValueOid ||
                    this.state.rxData.numericDisplayDecimals !== prevRxDataNumeric.numericDisplayDecimals ||
                    this.state.rxData.numericDisplayDecimalMode !== prevRxDataNumeric.numericDisplayDecimalMode ||
                    this.state.rxData.numericDisplayDecimalSeparator !==
                        prevRxDataNumeric.numericDisplayDecimalSeparator ||
                    this.state.rxData.numericDisplayThousandSeparator !==
                        prevRxDataNumeric.numericDisplayThousandSeparator ||
                    this.state.rxData.numericDisplayUnit !== prevRxDataNumeric.numericDisplayUnit ||
                    this.state.rxData.numericDisplayPrefix !== prevRxDataNumeric.numericDisplayPrefix ||
                    this.state.rxData.numericDisplaySuffix !== prevRxDataNumeric.numericDisplaySuffix ||
                    this.state.rxData.numericDisplayUseColorThresholds !==
                        prevRxDataNumeric.numericDisplayUseColorThresholds ||
                    this.state.rxData.numericDisplayThresholdLow !== prevRxDataNumeric.numericDisplayThresholdLow ||
                    this.state.rxData.numericDisplayThresholdHigh !== prevRxDataNumeric.numericDisplayThresholdHigh ||
                    this.state.rxData.numericDisplayColorLow !== prevRxDataNumeric.numericDisplayColorLow ||
                    this.state.rxData.numericDisplayColorMedium !== prevRxDataNumeric.numericDisplayColorMedium ||
                    this.state.rxData.numericDisplayColorHigh !== prevRxDataNumeric.numericDisplayColorHigh ||
                    this.state.rxData.numericDisplayValueMapping !== prevRxDataNumeric.numericDisplayValueMapping ||
                    this.state.rxData.numericDisplayFormula !== prevRxDataNumeric.numericDisplayFormula;

                if (numericConfigChanged) {
                    // Config changed: reinitialize (this will load and format the value)
                    this.initializeModes();
                    void this.numericDisplayMode.initialize();
                } else if (this.state.rxData.numericDisplayValueOid) {
                    // Only check OID value change if config did NOT change
                    // (to avoid double setState which causes React error #185)
                    const value = this.getPropertyValue('numericDisplayValueOid');
                    if (value !== null && value !== undefined) {
                        const numValue = Number(value);
                        // Compare with rawValue (before formula), not value (after formula)!
                        if (numValue !== this.state.numericDisplay.rawValue) {
                            this.numericDisplayMode.handleStateChange(this.state.rxData.numericDisplayValueOid, value);
                        }
                    }
                }
                break;
            }

            case FlexMode.STRING_DISPLAY: {
                // OID Value Change
                if (this.state.rxData.stringDisplayValueOid) {
                    const value = this.getPropertyValue('stringDisplayValueOid');
                    if (value !== null && value !== undefined) {
                        if (value !== this.state.stringDisplay.value) {
                            this.stringDisplayMode.handleStateChange(this.state.rxData.stringDisplayValueOid, value);
                        }
                    }
                }

                // Config change -> Reinitialize
                const prevRxDataString = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                const stringConfigChanged =
                    this.state.rxData.stringDisplayValueOid !== prevRxDataString.stringDisplayValueOid ||
                    this.state.rxData.stringDisplayMaxLength !== prevRxDataString.stringDisplayMaxLength ||
                    this.state.rxData.stringDisplayEllipsis !== prevRxDataString.stringDisplayEllipsis ||
                    this.state.rxData.stringDisplayTextTransform !== prevRxDataString.stringDisplayTextTransform ||
                    this.state.rxData.stringDisplayPrefix !== prevRxDataString.stringDisplayPrefix ||
                    this.state.rxData.stringDisplaySuffix !== prevRxDataString.stringDisplaySuffix ||
                    this.state.rxData.stringDisplayValueMapping !== prevRxDataString.stringDisplayValueMapping;

                if (stringConfigChanged) {
                    this.initializeModes();
                    void this.stringDisplayMode.initialize();
                }
                break;
            }

            case FlexMode.NAVIGATION: {
                const prevRxDataNav = prevState.rxData as unknown as OneIconToRuleThemAllRxData;
                const targetViewChanged = this.state.rxData.navigationTargetView !== prevRxDataNav.navigationTargetView;
                const activeViewChanged = this.props.context.activeView !== prevProps.context.activeView;

                if (targetViewChanged) {
                    this.initializeModes();
                    void this.navigationMode.initialize();
                }
                if (targetViewChanged || activeViewChanged) {
                    this.navigationMode.updateActiveView(this.props.context.activeView);
                }
                break;
            }
        }
    }

    componentWillUnmount(): void {
        // Cleanup dimmer timeout
        this.dimmerMode.destroy();
        // Cleanup window shutter mode
        this.windowShutterMode.destroy();
        // Cleanup navigation mode (no-op, but kept for consistency)
        this.navigationMode?.destroy();
    }

    // ========================================
    // HELPERS
    // ========================================

    private translate(key: string): string {
        const lang = (this.props.context.lang || 'en') as 'en' | 'de';
        const prefix = translations.prefix || 'vis_2_widgets_deluxe_';
        const fullKey = `${prefix}${key}`;

        // Try to get translation for current language
        if (translations[lang] && typeof translations[lang] === 'object') {
            const value = (translations[lang] as Record<string, string>)[fullKey];
            if (value) {
                return value;
            }
        }

        // Fallback to English
        if (translations.en && typeof translations.en === 'object') {
            const value = (translations.en as Record<string, string>)[fullKey];
            if (value) {
                return value;
            }
        }

        // Return key if no translation found
        return key;
    }

    private toBool = (value: unknown): boolean => {
        if (typeof value === 'boolean') {
            return value;
        }
        if (typeof value === 'number') {
            return value > 0;
        }
        if (typeof value === 'string') {
            return value === 'true' || value === '1';
        }
        return false;
    };

    private async fetchOidName(): Promise<void> {
        const oid = this.state.rxData.controlOid || this.state.rxData.heatingSetpointOid;
        if (!oid) {
            return;
        }

        try {
            const obj = await this.props.context.socket.getObject(oid);
            if (obj?.common?.name) {
                const name =
                    typeof obj.common.name === 'object'
                        ? obj.common.name[this.props.context.lang] ||
                          obj.common.name.en ||
                          Object.values(obj.common.name)[0]
                        : obj.common.name;
                this.setState({ oidName: String(name) });
            }
        } catch (error) {
            console.error('[OneIconToRuleThemAll] Error fetching OID name:', error);
        }
    }

    // ========================================
    // EVENT HANDLERS
    // ========================================

    private handleClick = (): void => {
        if (this.state.editMode) {
            return;
        }

        switch (this.state.rxData.mode) {
            case FlexMode.DIMMER_DIALOG:
            case FlexMode.HEATING_KNX:
                this.setState({ dialog: true });
                break;

            case FlexMode.WINDOW_SHUTTER:
                // Kein Dialog wenn noShutter aktiviert ist
                if (!this.state.rxData.noShutter) {
                    this.setState({ dialog: true });
                }
                break;

            case FlexMode.SWITCH:
                this.switchMode.toggle(this.state.switch.isOn, this.state.editMode);
                break;

            case FlexMode.NUMERIC_DISPLAY:
            case FlexMode.STRING_DISPLAY: {
                const clickAction = this.state.rxData.displayClickAction ?? ClickAction.NONE;

                if (clickAction === ClickAction.NAVIGATE) {
                    const targetView = this.state.rxData.displayTargetView;
                    if (targetView) {
                        // Navigation to another view

                        (window as any).vis?.changeView?.(targetView);
                    }
                }
                // ClickAction.NONE -> Noop
                break;
            }

            case FlexMode.NAVIGATION: {
                const targetView = this.state.rxData.navigationTargetView;
                if (targetView) {
                    this.props.context.changeView(targetView);
                }
                break;
            }
        }
    };

    private handleDialogClose = (): void => {
        this.setState({ dialog: false });
    };

    // ========================================
    // RENDER HELPERS
    // ========================================

    private getIsActive(): boolean {
        switch (this.state.rxData.mode) {
            case FlexMode.HEATING_KNX:
                return this.heatingMode.isActive(this.state.heating.setpointValue, this.state.heating.valveValue);
            case FlexMode.DIMMER_DIALOG:
                return this.dimmerMode.isActive(this.state.dimmer.localValue);
            case FlexMode.SWITCH:
                return this.switchMode.isActive(this.state.switch.isOn);
            case FlexMode.WINDOW_SHUTTER:
                return this.windowShutterMode.isActive(this.state.windowShutter);
            case FlexMode.NUMERIC_DISPLAY:
                return this.numericDisplayMode.isActive(this.state.numericDisplay);
            case FlexMode.STRING_DISPLAY:
                return this.stringDisplayMode.isActive(this.state.stringDisplay);
            case FlexMode.NAVIGATION:
                return this.navigationMode.isActive(this.state.navigation);
            default:
                return false;
        }
    }

    private getTopText(): string | undefined {
        const mode = this.state.rxData.mode;
        const iconPos = this.state.rxData.displayIconPosition ?? IconPosition.TOP;

        if (mode === FlexMode.HEATING_KNX) {
            return this.heatingMode.formatTemperature(this.state.heating.setpointValue);
        }

        // Display modes: Show value as topText when icon is at bottom (vertical layout only)
        if (mode === FlexMode.NUMERIC_DISPLAY || mode === FlexMode.STRING_DISPLAY) {
            // Only use top/bottom text for vertical layouts
            if (iconPos === IconPosition.BOTTOM) {
                return mode === FlexMode.NUMERIC_DISPLAY
                    ? this.state.numericDisplay.formattedValue
                    : this.state.stringDisplay.formattedValue;
            }
        }

        return undefined;
    }

    private getBottomText(): string | undefined {
        const mode = this.state.rxData.mode;
        const iconPos = this.state.rxData.displayIconPosition ?? IconPosition.TOP;

        switch (mode) {
            case FlexMode.HEATING_KNX:
                return this.heatingMode.formatValvePosition(this.state.heating.valveValue);
            case FlexMode.DIMMER_DIALOG:
                if (this.state.rxData.showPercentage) {
                    return `${Math.round(this.state.dimmer.localValue)}%`;
                }
                break;
            case FlexMode.SWITCH:
                if (this.state.rxData.showStatusText) {
                    return this.state.switch.isOn
                        ? this.state.rxData.statusOnText || 'ON'
                        : this.state.rxData.statusOffText || 'OFF';
                }
                break;
            case FlexMode.NUMERIC_DISPLAY:
            case FlexMode.STRING_DISPLAY:
                // Show value as bottomText only for vertical layout with icon on top
                if (iconPos === IconPosition.TOP) {
                    return mode === FlexMode.NUMERIC_DISPLAY
                        ? this.state.numericDisplay.formattedValue
                        : this.state.stringDisplay.formattedValue;
                }
                break;
        }
        return undefined;
    }

    /**
     * Effective icon position for layout-aware modes (display + navigation).
     *
     * For navigation, the user configures *label* position; the icon sits opposite,
     * so we invert the chosen value to get the icon-position the layout components expect.
     */
    private getEffectiveIconPosition(): IconPosition {
        if (this.state.rxData.mode === FlexMode.NAVIGATION) {
            const labelPos = this.state.rxData.navigationLabelPosition ?? IconPosition.BOTTOM;
            switch (labelPos) {
                case IconPosition.TOP:
                    return IconPosition.BOTTOM;
                case IconPosition.BOTTOM:
                    return IconPosition.TOP;
                case IconPosition.LEFT:
                    return IconPosition.RIGHT;
                case IconPosition.RIGHT:
                    return IconPosition.LEFT;
                default:
                    return IconPosition.TOP;
            }
        }
        return this.state.rxData.displayIconPosition ?? IconPosition.TOP;
    }

    /**
     * True for navigation mode only when a label is configured —
     * an empty label falls back to the IconWithStatus rendering path.
     */
    private hasNavigationLabel(): boolean {
        return this.state.rxData.mode === FlexMode.NAVIGATION && !!this.state.rxData.navigationLabel?.trim();
    }

    /**
     * Check if display/navigation mode uses horizontal layout
     */
    private isHorizontalDisplayLayout(): boolean {
        const mode = this.state.rxData.mode;
        const isDisplay = mode === FlexMode.NUMERIC_DISPLAY || mode === FlexMode.STRING_DISPLAY;
        const isNavWithLabel = this.hasNavigationLabel();

        if (!isDisplay && !isNavWithLabel) {
            return false;
        }

        const iconPos = this.getEffectiveIconPosition();
        return iconPos === IconPosition.LEFT || iconPos === IconPosition.RIGHT;
    }

    /**
     * Check if display/navigation mode uses vertical layout (top/bottom)
     */
    private isVerticalDisplayLayout(): boolean {
        const mode = this.state.rxData.mode;
        const isDisplay = mode === FlexMode.NUMERIC_DISPLAY || mode === FlexMode.STRING_DISPLAY;
        const isNavWithLabel = this.hasNavigationLabel();

        if (!isDisplay && !isNavWithLabel) {
            return false;
        }

        const iconPos = this.getEffectiveIconPosition();
        return iconPos === IconPosition.TOP || iconPos === IconPosition.BOTTOM;
    }

    /**
     * Get the display value for horizontal/vertical layouts
     */
    private getDisplayValue(): string {
        const mode = this.state.rxData.mode;

        if (mode === FlexMode.NUMERIC_DISPLAY) {
            return this.state.numericDisplay.formattedValue;
        } else if (mode === FlexMode.STRING_DISPLAY) {
            return this.state.stringDisplay.formattedValue;
        } else if (mode === FlexMode.NAVIGATION) {
            return this.state.rxData.navigationLabel ?? '';
        }

        return '--';
    }

    /**
     * Get text color for display/navigation modes
     */
    private getDisplayTextColor(): string | undefined {
        // Heating mode: own text color
        if (this.state.rxData.mode === FlexMode.HEATING_KNX) {
            return this.state.rxData.heatingStatusTextColor || '#555555';
        }

        // Numeric Display: Threshold color has priority
        if (this.state.rxData.mode === FlexMode.NUMERIC_DISPLAY) {
            if (this.state.numericDisplay.currentColor) {
                return this.state.numericDisplay.currentColor;
            }
        }

        // Navigation: separate active/inactive label colors with hard-coded fallbacks
        if (this.state.rxData.mode === FlexMode.NAVIGATION) {
            return this.getIsActive()
                ? this.state.rxData.navigationLabelActiveColor || '#FFC107'
                : this.state.rxData.navigationLabelColor || '#555555';
        }

        // Display modes: configured text color (default: #555555)
        return this.state.rxData.displayTextColor || '#555555';
    }

    /**
     * Effective font size for layout value/label.
     */
    private getDisplayValueFontSize(): number {
        if (this.state.rxData.mode === FlexMode.NAVIGATION) {
            return this.state.rxData.navigationLabelFontSize ?? 14;
        }
        return this.state.rxData.displayValueFontSize ?? this.state.rxData.statusFontSize ?? 14;
    }

    /**
     * Effective text alignment for value/label.
     */
    private getDisplayTextAlign(): TextAlign | undefined {
        if (this.state.rxData.mode === FlexMode.NAVIGATION) {
            return this.state.rxData.navigationLabelTextAlign ?? 'center';
        }
        return this.state.rxData.displayTextAlign;
    }

    /**
     * Icon color resolution. Falls back to hard-coded defaults when the user
     * cleared the configured value (vis-2 stores '' instead of restoring the default).
     */
    private getIconColor(): string {
        const isActive = this.getIsActive();
        const active = this.state.rxData.activeColor || '#FFC107';
        const inactive = this.state.rxData.inactiveColor || '#555555';
        return isActive ? active : inactive;
    }

    private renderDialogContent(): React.JSX.Element {
        const primaryColor = this.state.rxData.dialogPrimaryColor || '#2196F3';

        switch (this.state.rxData.mode) {
            case FlexMode.HEATING_KNX:
                return (
                    <HeatingDialog
                        setpointValue={this.state.heating.setpointValue}
                        valveValue={this.state.heating.valveValue}
                        currentMode={this.state.heating.currentMode}
                        modes={this.heatingMode.getModes()}
                        controlType={this.state.rxData.heatingModeControlType || 'button'}
                        primaryColor={primaryColor}
                        valveLabel={this.translate('heating_valve_label')}
                        operatingModeLabel={this.translate('heating_mode_label')}
                        formatTemperature={v => this.heatingMode.formatTemperature(v)}
                        formatValvePosition={v => this.heatingMode.formatValvePosition(v)}
                        getCurrentModeName={m => this.heatingMode.getCurrentModeName(m)}
                        onIncrease={() => this.heatingMode.handleIncrease(this.state.editMode)}
                        onDecrease={() => this.heatingMode.handleDecrease(this.state.editMode)}
                        onModeSwitch={() =>
                            this.heatingMode.handleModeSwitch(this.state.heating.currentMode, this.state.editMode)
                        }
                        onModeSelect={v => this.heatingMode.handleModeSelect(v, this.state.editMode)}
                    />
                );

            case FlexMode.DIMMER_DIALOG:
                return (
                    <DimmerDialog
                        localValue={this.state.dimmer.localValue}
                        minValue={this.state.rxData.dimmerMinValue ?? 0}
                        maxValue={this.state.rxData.dimmerMaxValue ?? 100}
                        step={this.state.rxData.dimmerStep ?? 1}
                        showQuickButtons={this.state.rxData.dimmerShowQuickButtons ?? true}
                        primaryColor={primaryColor}
                        onChange={(_e, value) => this.dimmerMode.handleDimmerChange(value, this.state.editMode)}
                        onChangeCommitted={(_e, value) =>
                            this.dimmerMode.handleDimmerChangeCommitted(value, this.state.editMode)
                        }
                        onQuickSet={value => this.dimmerMode.handleQuickSet(value, this.state.editMode)}
                    />
                );

            case FlexMode.WINDOW_SHUTTER:
                return (
                    <WindowShutterDialog
                        panes={this.state.windowShutter.paneStates}
                        shutterPosition={this.state.windowShutter.shutterPosition ?? 0}
                        shutterInvert={this.state.rxData.shutterInvert ?? false}
                        primaryColor={primaryColor}
                        paneClosedColor={this.state.rxData.windowPaneClosedColor || '#999999'}
                        paneOpenColor={this.state.rxData.windowPaneOpenColor || '#FFC107'}
                        paneTiltColor={this.state.rxData.windowPaneTiltColor || '#FF9800'}
                        onShutterChange={value => this.windowShutterMode.setShutterPosition(value)}
                        onShutterUp={
                            this.state.rxData.shutterUpOid || this.state.rxData.shutterPositionOid
                                ? () => this.windowShutterMode.shutterUp()
                                : undefined
                        }
                        onShutterDown={
                            this.state.rxData.shutterDownOid || this.state.rxData.shutterPositionOid
                                ? () => this.windowShutterMode.shutterDown()
                                : undefined
                        }
                        onShutterStop={
                            this.state.rxData.shutterStopOid ? () => this.windowShutterMode.shutterStop() : undefined
                        }
                        windowStatusLabel={this.translate('window_shutter_status')}
                        shutterLabel={this.translate('window_shutter_label')}
                        upLabel={this.translate('window_shutter_up')}
                        downLabel={this.translate('window_shutter_down')}
                        stopLabel={this.translate('window_shutter_stop')}
                        closedLabel={this.translate('window_pane_state_closed')}
                        tiltedLabel={this.translate('window_pane_state_tilted')}
                        openLabel={this.translate('window_pane_state_open')}
                    />
                );

            default:
                return <></>;
        }
    }

    // ========================================
    // MAIN RENDER
    // ========================================

    renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
        super.renderWidgetBody(props);

        const titleColor = this.state.rxData.dialogTitleColor;
        const backgroundColor = this.state.rxData.dialogBackgroundColor;
        const dialogWidth = this.state.rxData.dialogWidth || 'xs';

        // Drei-Stufen Breakpoint: Mobile = nahezu vollflächig, Tablet = 80vw gekappt, Desktop = feste Breite mittig
        const widthMap: Record<'xs' | 'sm' | 'md', number> = { xs: 300, sm: 340, md: 420 };
        const targetWidth = widthMap[dialogWidth];
        const paperWidthSx = {
            width: 'calc(100vw - 24px) !important',
            maxWidth: 'calc(100vw - 24px) !important',
            minWidth: 'unset !important',
            '@media (min-width: 600px)': {
                width: `min(80vw, ${targetWidth}px) !important`,
                maxWidth: `${targetWidth}px !important`,
            },
            '@media (min-width: 960px)': {
                width: `${targetWidth}px !important`,
                maxWidth: `${targetWidth}px !important`,
            },
        };

        return (
            <CardWrapper
                showCard={this.state.rxData.showCard}
                backgroundColor={this.state.rxData.cardBackgroundColor}
                borderRadiusTL={this.state.rxData.cardBorderRadiusTL}
                borderRadiusTR={this.state.rxData.cardBorderRadiusTR}
                borderRadiusBL={this.state.rxData.cardBorderRadiusBL}
                borderRadiusBR={this.state.rxData.cardBorderRadiusBR}
                usedInWidget={props.widget.usedInWidget}
            >
                {this.state.rxData.mode === FlexMode.WINDOW_SHUTTER ? (
                    <WindowShutterIcon
                        panes={this.state.windowShutter.paneStates}
                        shutterPosition={this.state.windowShutter.shutterPosition ?? 0}
                        iconRotation={this.state.rxData.iconRotation ?? 0}
                        noShutter={this.state.rxData.noShutter}
                        frameColor={this.state.rxData.windowFrameColor || '#8B6F47'}
                        paneFrameColor={this.state.rxData.windowPaneFrameColor || '#999999'}
                        glassColor={this.state.rxData.windowGlassColor || '#87CEEB'}
                        handleColor={this.state.rxData.windowHandleColor || '#333333'}
                        paneOpenColor={this.state.rxData.windowPaneOpenColor || '#FFC107'}
                        paneTiltColor={this.state.rxData.windowPaneTiltColor || '#FF9800'}
                        shutterColor={this.state.rxData.windowShutterColor || '#666666'}
                        shutterShadowColor={this.state.rxData.windowShutterShadowColor || 'rgba(0, 0, 0, 0.4)'}
                        backgroundColor={this.state.rxData.windowBackgroundColorClosed || '#E0E0E0'}
                        hoverColor={this.state.rxData.windowHoverColor || 'rgba(0, 0, 0, 0.04)'}
                        onClick={this.handleClick}
                        editMode={this.state.editMode}
                    />
                ) : this.state.rxData.mode === FlexMode.SWITCH && this.state.rxData.switchDisplayStyle === 'toggle' ? (
                    <ToggleSwitchDisplay
                        isOn={this.state.switch.isOn}
                        onClick={this.handleClick}
                        editMode={this.state.editMode}
                        size={this.state.rxData.switchToggleSize ?? 'medium'}
                        trackOnColor={this.state.rxData.switchToggleTrackOnColor || '#1976d2'}
                        trackOffColor={this.state.rxData.switchToggleTrackOffColor || '#aaaaaa'}
                        knobOnColor={this.state.rxData.switchToggleKnobOnColor || '#ffffff'}
                        knobOffColor={this.state.rxData.switchToggleKnobOffColor || '#fafafa'}
                        label={
                            this.state.switch.isOn
                                ? this.state.rxData.switchToggleLabelOn
                                : this.state.rxData.switchToggleLabelOff
                        }
                        labelPosition={this.state.rxData.switchToggleLabelPosition ?? IconPosition.RIGHT}
                        labelOnColor={this.state.rxData.switchToggleLabelOnColor || '#FFC107'}
                        labelOffColor={this.state.rxData.switchToggleLabelOffColor || '#555555'}
                        labelFontSize={this.state.rxData.switchToggleLabelFontSize ?? 14}
                    />
                ) : this.isHorizontalDisplayLayout() ? (
                    <HorizontalDisplay
                        icon={this.state.rxData.icon}
                        iconSize={this.state.rxData.iconSize}
                        iconRotation={this.state.rxData.iconRotation}
                        iconColor={this.getIconColor()}
                        value={this.getDisplayValue()}
                        valueColor={this.getDisplayTextColor()}
                        valueFontSize={this.getDisplayValueFontSize()}
                        iconTextGap={this.state.rxData.displayIconTextGap ?? 8}
                        iconPosition={this.getEffectiveIconPosition() as IconPosition.LEFT | IconPosition.RIGHT}
                        onClick={this.handleClick}
                        editMode={this.state.editMode}
                        textAlign={this.getDisplayTextAlign()}
                    />
                ) : this.isVerticalDisplayLayout() ? (
                    <VerticalDisplay
                        icon={this.state.rxData.icon}
                        iconSize={this.state.rxData.iconSize}
                        iconRotation={this.state.rxData.iconRotation}
                        iconColor={this.getIconColor()}
                        value={this.getDisplayValue()}
                        valueColor={this.getDisplayTextColor()}
                        valueFontSize={this.getDisplayValueFontSize()}
                        iconTextGap={this.state.rxData.displayIconTextGap ?? 8}
                        iconPosition={this.getEffectiveIconPosition() as IconPosition.TOP | IconPosition.BOTTOM}
                        onClick={this.handleClick}
                        editMode={this.state.editMode}
                        textAlign={this.getDisplayTextAlign()}
                    />
                ) : (
                    <IconWithStatus
                        icon={this.state.rxData.icon}
                        iconInactive={this.state.rxData.iconInactive}
                        useDifferentInactiveIcon={this.state.rxData.useDifferentInactiveIcon}
                        iconSize={this.state.rxData.iconSize}
                        iconRotation={this.state.rxData.iconRotation}
                        activeColor={this.state.rxData.activeColor || '#FFC107'}
                        inactiveColor={this.state.rxData.inactiveColor || '#555555'}
                        isActive={this.getIsActive()}
                        onClick={this.handleClick}
                        editMode={this.state.editMode}
                        topText={this.getTopText()}
                        bottomText={this.getBottomText()}
                        statusFontSize={this.state.rxData.displayValueFontSize ?? this.state.rxData.statusFontSize}
                        topTextColor={this.getDisplayTextColor()}
                        bottomTextColor={this.getDisplayTextColor()}
                    />
                )}

                {/* Portal: Render dialog directly into document.body to escape vis-2's CSS context */}
                {this.state.dialog &&
                    ReactDOM.createPortal(
                        <Dialog
                            maxWidth={dialogWidth}
                            open={true}
                            onClose={this.handleDialogClose}
                            sx={{
                                // Force fixed positioning relative to viewport
                                position: 'fixed !important',
                                top: '0 !important',
                                left: '0 !important',
                                right: '0 !important',
                                bottom: '0 !important',
                                zIndex: '9999 !important',
                                // Center the container
                                '& .MuiDialog-container': {
                                    display: 'flex !important',
                                    alignItems: 'center !important',
                                    justifyContent: 'center !important',
                                    height: '100vh !important',
                                    width: '100vw !important',
                                },
                                '& .MuiDialog-paper': {
                                    ...paperWidthSx,
                                    margin: '0 !important',
                                    maxHeight: 'calc(100vh - 32px) !important',
                                    position: 'relative !important',
                                    ...(backgroundColor ? { backgroundColor } : {}),
                                },
                            }}
                        >
                            <DialogTitle
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 2,
                                    ...(titleColor ? { color: titleColor } : {}),
                                }}
                            >
                                {(() => {
                                    const accentColor = this.state.rxData.dialogPrimaryColor || '#2196F3';
                                    const userIcon = this.state.rxData.icon;
                                    if (this.state.rxData.mode === FlexMode.WINDOW_SHUTTER) {
                                        return <WindowIcon sx={{ fontSize: 28, color: accentColor, flexShrink: 0 }} />;
                                    }
                                    if (userIcon && userIcon.trim() !== '') {
                                        return (
                                            <Icon
                                                src={userIcon}
                                                color={accentColor}
                                                style={{ width: 28, height: 28, flexShrink: 0 }}
                                            />
                                        );
                                    }
                                    return null;
                                })()}
                                <Typography
                                    variant="h5"
                                    sx={{
                                        fontWeight: 500,
                                        flex: 1,
                                        minWidth: 0,
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        ...(titleColor ? { color: titleColor } : {}),
                                    }}
                                >
                                    {this.state.rxData.dialogTitle || this.state.oidName || 'Control'}
                                </Typography>
                                <IconButton
                                    sx={{
                                        marginLeft: 'auto',
                                        flexShrink: 0,
                                        ...(titleColor ? { color: titleColor } : {}),
                                    }}
                                    onClick={this.handleDialogClose}
                                >
                                    <Close />
                                </IconButton>
                            </DialogTitle>
                            <DialogContent>{this.renderDialogContent()}</DialogContent>
                        </Dialog>,
                        document.body,
                    )}
            </CardWrapper>
        );
    }
}

export default OneIconToRuleThemAll;
