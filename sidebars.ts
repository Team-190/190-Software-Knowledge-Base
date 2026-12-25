import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import horseCourse from './training/templates/courses/horse/course.json';
import turnoverCourse from './training/templates/courses/turnover/course.json';
import doomspiralCourse from './training/templates/courses/doomspiral/course.json';
import stackupCourse from './training/templates/courses/stackup/course.json';
import redundancyCourse from './training/templates/courses/redundancy/course.json';
import pootCourse from './training/templates/courses/poot/course.json';
import plainJavaCourse from './training/templates/courses/plain-java/course.json';

/** A track's sidebar (robots and Plain Java): its overview page, then one category per `unit` in course.json. */
function robotTrack(label: string, dir: string, course: {lessons: {doc: string; unit?: string}[]}) {
    const units: {type: 'category'; label: string; items: string[]}[] = [];
    for (const lesson of course.lessons) {
        const unit = lesson.unit ?? 'Lessons';
        if (units.at(-1)?.label !== unit) units.push({type: 'category', label: unit, items: []});
        units.at(-1)!.items.push(lesson.doc);
    }
    return {type: 'category' as const, label, link: {type: 'doc' as const, id: `training/${dir}/OVERVIEW`}, items: units};
}

const sidebars: SidebarsConfig = {
    tutorialSidebar: [
        'README',
        {
            type: 'category',
            label: 'Documentation',
            className: 'sidebarSectionHeader',
            collapsible: false,
            collapsed: false,
            items: [
                {
                    type: 'category',
                    label: 'FRC Hardware',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        'hardware_context/HARDWARE_CONTEXT',
                        {
                            type: 'category',
                            label: '🧠 Robot Controller',
                            link: {
                                type: 'doc',
                                id: 'hardware_context/robot_controller/ROBOT_CONTROLLER',
                            },
                            collapsed: true,
                            items: [
                                'hardware_context/robot_controller/ROBORIO',
                                'hardware_context/robot_controller/SYSTEMCORE'
                            ],
                        },
                        'hardware_context/RADIO'
                    ],
                },
                {
                    type: 'category',
                    label: 'Java',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        'java/JAVA_INTRODUCTION',
                        {
                            type: 'category',
                            label: '🧑‍💻 Fundamental Concepts',
                            link: {
                                type: 'doc',
                                id: 'java/FUNDAMENTALS',
                            },
                            collapsed: true,
                            items: [
                                'java/fundamentals/PROGRAM_SKELETON',
                                'java/fundamentals/DATA_TYPES',
                                'java/fundamentals/FLOATING_POINT',
                                'java/fundamentals/VARIABLES',
                                'java/fundamentals/CONSTANTS',
                                'java/fundamentals/EXPRESSIONS',
                                'java/fundamentals/OPERATORS',
                                'java/fundamentals/TYPE_CASTING',
                                'java/fundamentals/IO'
                            ],
                        },
                        {
                            type: 'category',
                            label: '🛃 Control Flow',
                            link: {
                                type: 'doc',
                                id: 'java/CONTROL_FLOW',
                            },
                            collapsed: true,
                            items: [
                                'java/control_flow/CONDITIONALS',
                                'java/control_flow/SWITCH',
                                'java/control_flow/LOOPS',
                                'java/control_flow/LOOP_CONTROL'
                            ],
                        },
                        {
                            type: 'category',
                            label: '🧩 Object Oriented Programming',
                            link: {
                                type: 'doc',
                                id: 'java/OOP',
                            },
                            collapsed: true,
                            items: [
                                'java/oop/CLASSES_AND_OBJECTS',
                                'java/oop/CONSTRUCTORS',
                                'java/oop/ACCESS_MODIFIERS',
                                'java/oop/STATIC_VS_INSTANCE',
                                'java/oop/INHERITANCE',
                                'java/oop/POLYMORPHISM',
                                'java/oop/ABSTRACT_CLASSES',
                                'java/oop/INTERFACES',
                                'java/oop/PACKAGES_AND_IMPORTS'
                            ],
                        },
                        {
                            type: 'category',
                            label: '🗄️ Data Structures',
                            link: {
                                type: 'doc',
                                id: 'java/DATA_STRUCTURES',
                            },
                            collapsed: true,
                            items: [
                                'java/data_structures/ARRAYS',
                                'java/data_structures/ARRAYLIST',
                                'java/data_structures/LINKED_LIST',
                                'java/data_structures/STACKS_AND_QUEUES',
                                'java/data_structures/HASHMAP_HASHSET',
                                'java/data_structures/ITERATION'
                            ],
                        },
                        {
                            type: 'category',
                            label: '🚀 Advanced Concepts',
                            link: {
                                type: 'doc',
                                id: 'java/ADVANCED_CONCEPTS',
                            },
                            collapsed: true,
                            items: [
                                'java/advanced_concepts/EXCEPTIONS',
                                'java/advanced_concepts/GENERICS',
                                'java/advanced_concepts/LAMBDAS',
                                'java/advanced_concepts/STREAMS',
                                'java/advanced_concepts/ENUMS',
                                'java/advanced_concepts/RECORDS',
                                'java/advanced_concepts/OPTIONAL',
                                'java/advanced_concepts/FUNCTIONAL_INTERFACES',
                                'java/advanced_concepts/BUILDER_PATTERN'
                            ],
                        },
                    ],
                },
                {
                    type: 'category',
                    label: '190 Robot Code',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        {
                            type: 'category',
                            label: '🔄 Robot Code Lifecycle',
                            link: {
                                type: 'doc',
                                id: 'robot_code/ROBOT_CODE_LIFECYCLE',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🌉 Robot Code Architecture',
                            link: {
                                type: 'doc',
                                id: 'robot_code/ROBOT_CODE_ARCHITECTURE',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🧰 FRC Hardware',
                            link: {
                                type: 'doc',
                                id: 'robot_code/FRC_HARDWARE',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🗃️ Hardware Abstraction',
                            link: {
                                type: 'doc',
                                id: 'robot_code/HARDWARE_ABSTRACTION',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '📐 Geometry Concepts',
                            link: {
                                type: 'doc',
                                id: 'robot_code/GEOMETRY_CONCEPTS',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🌐 Subsystem State Management',
                            link: {
                                type: 'doc',
                                id: 'robot_code/SUBSYSTEM_STATE_MANAGEMENT',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🪵 Logging',
                            link: {
                                type: 'doc',
                                id: 'robot_code/LOGGING',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '📶 NetworkTables',
                            link: {
                                type: 'doc',
                                id: 'robot_code/NETWORKTABLES',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🐐 GompeiLib',
                            link: {
                                type: 'doc',
                                id: 'robot_code/gompeilib/GOMPEILIB',
                            },
                            collapsed: true,
                            items: [
                                'robot_code/gompeilib/LIBRARY_INTEGRATION',
                                'robot_code/gompeilib/SYNC',
                                'robot_code/gompeilib/MAKING_CHANGES',
                                'robot_code/gompeilib/UNIT_TESTING'
                            ],
                        },
                    ],
                },
                {
                    type: 'category',
                    label: 'Controls',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        'controls/INTRODUCTION_TO_CONTROLS',
                        {
                            type: 'category',
                            label: '💡 Open Loop Control',
                            link: {
                                type: 'doc',
                                id: 'controls/open_loop_control/OPEN_LOOP_CONTROL',
                            },
                            collapsed: true,
                            items: [
                                'controls/open_loop_control/PERCENT_OUTPUT',
                                'controls/open_loop_control/VOLTAGE_CONTROL',
                                'controls/open_loop_control/FEEDFORWARD',
                                'controls/open_loop_control/COMPARISON',
                            ],
                        },
                        {
                            type: 'category',
                            label: '➰ Closed Loop Control',
                            link: {
                                type: 'doc',
                                id: 'controls/closed_loop_control/CLOSED_LOOP_CONTROL',
                            },
                            collapsed: true,
                            items: [
                                'controls/closed_loop_control/PROPORTIONAL',
                                'controls/closed_loop_control/INTEGRAL',
                                'controls/closed_loop_control/DERIVATIVE',
                                'controls/closed_loop_control/PID_TUNING',
                                'controls/closed_loop_control/COMPARISON',
                            ],
                        },
                        {
                            type: 'category',
                            label: '🎛️ Motion Profiles',
                            link: {
                                type: 'doc',
                                id: 'controls/motion_profiling/MOTION_PROFILING',
                            },
                            collapsed: true,
                            items: [
                                'controls/motion_profiling/TRAPEZOIDAL',
                                'controls/motion_profiling/S_CURVE',
                                'controls/motion_profiling/FEEDFORWARD_WITH_PROFILES',
                                'controls/motion_profiling/COMPARISON',
                            ],
                        },
                        {
                            type: 'category',
                            label: '🏍️ Motors and Commutation',
                            link: {
                                type: 'doc',
                                id: 'controls/motors/MOTORS',
                            },
                            collapsed: true,
                            items: [
                                'controls/motors/BRUSHED_MOTORS',
                                'controls/motors/BRUSHLESS_MOTORS',
                                'controls/motors/SIX_STEP_COMMUTATION',
                                'controls/motors/SINUSOIDAL_COMMUTATION',
                                'controls/motors/FIELD_ORIENTED_CONTROL',
                                'controls/motors/MOTOR_CHARACTERISTICS',
                                'controls/motors/TORQUE_RIPPLE',
                                'controls/motors/COMPARISON',
                            ],
                        },
                        {
                            type: 'category',
                            label: '📟 Hardware Communication',
                            link: {
                                type: 'doc',
                                id: 'controls/hardware_communication/HARDWARE_COMMUNICATION',
                            },
                            collapsed: true,
                            items: [
                                'controls/hardware_communication/PWM',
                                'controls/hardware_communication/UART',
                                'controls/hardware_communication/SPI',
                                'controls/hardware_communication/I2C',
                                'controls/hardware_communication/CAN_BUS',
                                'controls/hardware_communication/ETHERNET',
                                'controls/hardware_communication/COMPARISON',
                            ],
                        },
                    ],
                },
                {
                    type: 'category',
                    label: 'Networking',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        'networking/NETWORKING',
                        'networking/IP_ADDRESSES',
                        'networking/PORTS_AND_TRANSPORT',
                        'networking/DNS',
                        'networking/ROBOT_NETWORK',
                    ],
                },
                {
                    type: 'category',
                    label: 'Vision & Localization',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        'vision_localization/VISION_LOCALIZATION_INTRODUCTION',
                        {
                            type: 'category',
                            label: '🧭 Coordinate Frames',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/COORDINATE_FRAMES',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🛞 Odometry',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/ODOMETRY',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🏷️ Landmarks & AprilTags',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/LANDMARKS',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🔧 Hardware',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/HARDWARE',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🔍 Vision Processing',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/VISION_PROCESSING',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '📍 Pose Estimation',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/POSE_ESTIMATION',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🎯 Sensor Fusion',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/SENSOR_FUSION',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '⏱️ Latency',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/LATENCY',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🚀 Advanced Vision Techniques',
                            link: {
                                type: 'doc',
                                id: 'vision_localization/ADVANCED_VISION_TECHNIQUES',
                            },
                            collapsed: true,
                            items: [],
                        },
                    ],
                },
                {
                    type: 'category',
                    label: 'Software Engineering Practices',
                    link: {
                        type: 'generated-index',
                    },
                    collapsed: true,
                    items: [
                        {
                            type: 'category',
                            label: '🔀 Git Standards',
                            link: {
                                type: 'doc',
                                id: 'software_engineering_practices/GIT_STANDARDS',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '✅ Code Quality',
                            link: {
                                type: 'doc',
                                id: 'software_engineering_practices/CODE_QUALITY',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '📈 Team Development',
                            link: {
                                type: 'doc',
                                id: 'software_engineering_practices/TEAM_DEVELOPMENT',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '📝 Contributing Guidelines',
                            link: {
                                type: 'doc',
                                id: 'software_engineering_practices/CONTRIBUTING_GUIDELINES',
                            },
                            collapsed: true,
                            items: [],
                        },
                        {
                            type: 'category',
                            label: '🤖 AI Policy',
                            link: {
                                type: 'doc',
                                id: 'software_engineering_practices/AI_POLICY',
                            },
                            collapsed: true,
                            items: []
                        }
                    ],
                },
            ],
        },
        {
            type: 'html',
            value: '<hr style="margin: 0.5rem 0; border-color: #606770;" />',
            defaultStyle: true,
        },
        {
            type: 'category',
            label: 'Training',
            className: 'sidebarSectionHeader',
            collapsible: false,
            collapsed: false,
            items: [
                'training/TRAINING_OVERVIEW',
                'training/IDE_SHORTCUTS',
                robotTrack('Plain Java', 'plain_java', plainJavaCourse),
                {
                    type: 'category',
                    label: 'XRP Java Course',
                    collapsed: true,
                    items: [
                        'training/xrp_java_course/XRP_SETUP',
                        'training/xrp_java_course/WPILIB_INSTALLATION',
                        'training/xrp_java_course/GITTING_STARTED',
                        'training/xrp_java_course/MAKING_IT_MOVE',
                        'training/xrp_java_course/DATA_DATA_EVERYWHERE',
                        'training/xrp_java_course/WHAT_ABOUT_DISTANCE',
                        'training/xrp_java_course/METHOD_TO_THE_MADNESS',
                        'training/xrp_java_course/TERMS_AND_CONDITIONALS_APPLY',
                        'training/xrp_java_course/ITS_CLASS_TIME',
                        'training/xrp_java_course/ON_THE_STRAIGHT_AND_NARROW',
                        'training/xrp_java_course/ROBOTS_HAVE_ECHOLOCATION',
                        'training/xrp_java_course/TURNING_POINT',
                        'training/xrp_java_course/KEEPING_A_SCHEDULE',
                    ],
                },
                {
                    type: 'category',
                    label: 'FRC Foundations',
                    collapsed: true,
                    items: [
                        'training/frc_foundations/FROM_XRP_TO_FRC',
                        'training/frc_foundations/PROJECT_ANATOMY',
                        'training/frc_foundations/IO_LAYERS',
                        'training/frc_foundations/COMMANDS_AND_TRIGGERS',
                        'training/frc_foundations/TUNING',
                        'training/frc_foundations/READING_API_DOCS',
                    ],
                },
                {
                    type: 'category',
                    label: '2026 · Rebuilt',
                    items: [
                        robotTrack('Horse', 'horse', horseCourse),
                        robotTrack('Turnover', 'turnover', turnoverCourse),
                        robotTrack('DoomSpiral', 'doomspiral', doomspiralCourse),
                    ],
                },
                {
                    type: 'category',
                    label: '2025 · Reefscape',
                    items: [
                        robotTrack('StackUp', 'stackup', stackupCourse),
                        robotTrack('Redundancy', 'redundancy', redundancyCourse),
                        robotTrack('Poot', 'poot', pootCourse),
                    ],
                },
            ],
        },
    ],
};

export default sidebars;