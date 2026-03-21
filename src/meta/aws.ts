import type { MetaModel } from '../types';

// AWS service colour palette (light fills, service-colour strokes)
const C = {
  // Containers
  accountFill: '#fafafa',   accountStroke: '#232f3e',
  regionFill:  '#f0f4ff',   regionStroke:  '#485bb5',
  vpcFill:     '#f0fdf4',   vpcStroke:     '#0f766e',
  subnetPubFill: '#fffbeb', subnetPubStroke: '#b45309',
  subnetPrvFill: '#f5f3ff', subnetPrvStroke: '#6d28d9',
  sgFill:      '#fff1f2',   sgStroke:       '#be123c',
  asgFill:     '#fef9ee',   asgStroke:      '#92400e',
  // Compute
  ec2Fill:     '#fff7ed',   ec2Stroke:      '#ea580c',
  lambdaFill:  '#fff7ed',   lambdaStroke:   '#c2410c',
  ecsFill:     '#fff7ed',   ecsStroke:      '#9a3412',
  // Networking
  igwFill:     '#eef2ff',   igwStroke:      '#4f46e5',
  natFill:     '#eef2ff',   natStroke:      '#6366f1',
  albFill:     '#eef2ff',   albStroke:      '#3730a3',
  cfFill:      '#eef2ff',   cfStroke:       '#4338ca',
  r53Fill:     '#eef2ff',   r53Stroke:      '#312e81',
  apigwFill:   '#eef2ff',   apigwStroke:    '#4f46e5',
  // Storage
  s3Fill:      '#f0fdf4',   s3Stroke:       '#15803d',
  efsFill:     '#f0fdf4',   efsStroke:      '#166534',
  // Database
  rdsFill:     '#eff6ff',   rdsStroke:      '#1d4ed8',
  dynamoFill:  '#eff6ff',   dynamoStroke:   '#1e40af',
  cacheFill:   '#eff6ff',   cacheStroke:    '#2563eb',
  // Messaging
  sqsFill:     '#fdf4ff',   sqsStroke:      '#a21caf',
  snsFill:     '#fdf4ff',   snsStroke:      '#86198f',
  ebFill:      '#fdf4ff',   ebStroke:       '#6b21a8',
  kinesFill:   '#fdf4ff',   kinesStroke:    '#7e22ce',
  // Security & Mgmt
  iamFill:     '#fff1f2',   iamStroke:      '#9f1239',
  cwFill:      '#f8fafc',   cwStroke:       '#475569',
};

const ALL_LEAVES = [
  'EC2Instance','LambdaFunction','ECSService','S3Bucket','EFS',
  'RDSInstance','DynamoDBTable','ElastiCache','LoadBalancer','APIGateway',
  'CloudFront','Route53','InternetGateway','NATGateway',
  'SQSQueue','SNSTopic','EventBridge','KinesisStream',
  'IAMRole','CloudWatch',
];
const ALL_NODES = ['AWSAccount','Region','VPC','Subnet','SecurityGroup','AutoScalingGroup', ...ALL_LEAVES];

export const awsMeta: MetaModel = {
  info: {
    name: 'AWS Infrastructure',
    version: '1.0',
    description: 'AWS CloudFormation resource types: compute, network, storage, database, messaging, security.',
  },

  nodeTypes: {
    // ── Containers ────────────────────────────────────────────────────────
    AWSAccount: {
      label: 'AWS Account',
      description: 'Top-level AWS account boundary.',
      style: { shape: 'container', icon: '☁', fill: C.accountFill, stroke: C.accountStroke, textColor: '#111827', strokeWidth: 1, strokeDash: '8,4', cornerRadius: 10, fontWeight: '700', fontSize: 13, headerHeight: 28 },
      behavior: { isContainer: true, canContain: ['Region'], resizable: true, defaultW: 1100, defaultH: 760, minW: 400, minH: 200 },
    },
    Region: {
      label: 'AWS Region',
      description: 'An AWS geographic region (e.g. us-east-1).',
      style: { shape: 'container', icon: '🌍', fill: C.regionFill, stroke: C.regionStroke, textColor: '#1e3a8a', strokeWidth: 1, strokeDash: '7,3', cornerRadius: 8, fontWeight: '700', fontSize: 12, headerHeight: 26 },
      behavior: { isContainer: true, canContain: ['VPC','S3Bucket','EFS','CloudFront','Route53','APIGateway','LambdaFunction','DynamoDBTable','SQSQueue','SNSTopic','EventBridge','KinesisStream','IAMRole','CloudWatch'], resizable: true, defaultW: 900, defaultH: 650, minW: 300, minH: 160 },
    },
    VPC: {
      label: 'VPC',
      description: 'AWS Virtual Private Cloud.',
      style: { shape: 'container', icon: '⬡', fill: C.vpcFill, stroke: C.vpcStroke, textColor: '#134e4a', strokeWidth: 1, strokeDash: '6,3', cornerRadius: 8, fontWeight: '600', fontSize: 12, headerHeight: 24 },
      behavior: { isContainer: true, canContain: ['Subnet','SecurityGroup','InternetGateway','NATGateway','LoadBalancer'], resizable: true, defaultW: 700, defaultH: 540, minW: 240, minH: 140 },
    },
    Subnet: {
      label: 'Subnet',
      description: 'A public or private subnet within a VPC.',
      style: { shape: 'container', icon: '▦', fill: C.subnetPrvFill, stroke: C.subnetPrvStroke, textColor: '#4c1d95', strokeWidth: 1, strokeDash: '5,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      behavior: { isContainer: true, canContain: ['EC2Instance','LambdaFunction','ECSService','RDSInstance','ElastiCache','LoadBalancer','NATGateway','AutoScalingGroup'], resizable: true, defaultW: 340, defaultH: 180, minW: 160, minH: 100 },
    },
    SecurityGroup: {
      label: 'Security Group',
      description: 'Firewall rules for EC2 instances.',
      style: { shape: 'container', icon: '🛡', fill: C.sgFill, stroke: C.sgStroke, textColor: '#881337', strokeWidth: 1, strokeDash: '4,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      behavior: { isContainer: true, canContain: ['EC2Instance','RDSInstance','ECSService'], resizable: true, defaultW: 240, defaultH: 160, minW: 140, minH: 90 },
    },
    AutoScalingGroup: {
      label: 'Auto Scaling Group',
      description: 'Manages a fleet of EC2 instances.',
      style: { shape: 'container', icon: '↕', fill: C.asgFill, stroke: C.asgStroke, textColor: '#78350f', strokeWidth: 1, strokeDash: '5,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      behavior: { isContainer: true, canContain: ['EC2Instance'], resizable: true, defaultW: 280, defaultH: 160, minW: 160, minH: 100 },
    },

    // ── Compute ───────────────────────────────────────────────────────────
    EC2Instance: {
      label: 'EC2 Instance',
      description: 'Amazon Elastic Compute Cloud virtual machine.',
      style: { shape: 'rect', icon: '🖥', fill: C.ec2Fill, stroke: C.ec2Stroke, textColor: '#7c2d12', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    LambdaFunction: {
      label: 'Lambda Function',
      description: 'AWS Lambda serverless function.',
      style: { shape: 'rect', icon: 'λ', fill: C.lambdaFill, stroke: C.lambdaStroke, textColor: '#7c2d12', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 90, minH: 40 },
    },
    ECSService: {
      label: 'ECS / Fargate',
      description: 'Amazon ECS service or Fargate task.',
      style: { shape: 'rect', icon: '📦', fill: C.ecsFill, stroke: C.ecsStroke, textColor: '#431407', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Networking ────────────────────────────────────────────────────────
    InternetGateway: {
      label: 'Internet Gateway',
      description: 'Connects a VPC to the public internet.',
      style: { shape: 'rect', icon: '🌐', fill: C.igwFill, stroke: C.igwStroke, textColor: '#312e81', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    NATGateway: {
      label: 'NAT Gateway',
      description: 'Allows outbound internet from private subnets.',
      style: { shape: 'rect', icon: '⇆', fill: C.natFill, stroke: C.natStroke, textColor: '#3730a3', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    LoadBalancer: {
      label: 'Load Balancer',
      description: 'ALB / NLB that distributes traffic.',
      style: { shape: 'rect', icon: '⚖', fill: C.albFill, stroke: C.albStroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 100, minH: 40 },
    },
    CloudFront: {
      label: 'CloudFront',
      description: 'AWS CDN distribution.',
      style: { shape: 'rect', icon: '🚀', fill: C.cfFill, stroke: C.cfStroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    Route53: {
      label: 'Route 53',
      description: 'AWS managed DNS service.',
      style: { shape: 'circle', icon: '⬡', fill: C.r53Fill, stroke: C.r53Stroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 10 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 72, defaultH: 72, minW: 56, minH: 56 },
    },
    APIGateway: {
      label: 'API Gateway',
      description: 'Managed REST/HTTP/WebSocket API endpoint.',
      style: { shape: 'rect', icon: '⬡', fill: C.apigwFill, stroke: C.apigwStroke, textColor: '#312e81', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Storage ───────────────────────────────────────────────────────────
    S3Bucket: {
      label: 'S3 Bucket',
      description: 'Amazon Simple Storage Service object store.',
      style: { shape: 'rect', icon: '🪣', fill: C.s3Fill, stroke: C.s3Stroke, textColor: '#14532d', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    EFS: {
      label: 'EFS',
      description: 'Elastic File System shared filesystem.',
      style: { shape: 'rect', icon: '📁', fill: C.efsFill, stroke: C.efsStroke, textColor: '#14532d', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 110, defaultH: 52, minW: 80, minH: 40 },
    },

    // ── Database ──────────────────────────────────────────────────────────
    RDSInstance: {
      label: 'RDS Instance',
      description: 'Amazon Relational Database Service.',
      style: { shape: 'cylinder', icon: '🗄', fill: C.rdsFill, stroke: C.rdsStroke, textColor: '#1e3a8a', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 72, minW: 80, minH: 56 },
    },
    DynamoDBTable: {
      label: 'DynamoDB',
      description: 'Amazon DynamoDB NoSQL table.',
      style: { shape: 'cylinder', icon: '⚡', fill: C.dynamoFill, stroke: C.dynamoStroke, textColor: '#1e3a8a', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 68, minW: 80, minH: 52 },
    },
    ElastiCache: {
      label: 'ElastiCache',
      description: 'In-memory cache (Redis or Memcached).',
      style: { shape: 'cylinder', icon: '⚡', fill: C.cacheFill, stroke: C.cacheStroke, textColor: '#1d4ed8', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 68, minW: 80, minH: 52 },
    },

    // ── Messaging ─────────────────────────────────────────────────────────
    SQSQueue: {
      label: 'SQS Queue',
      description: 'Simple Queue Service message queue.',
      style: { shape: 'rect', icon: '📨', fill: C.sqsFill, stroke: C.sqsStroke, textColor: '#701a75', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    SNSTopic: {
      label: 'SNS Topic',
      description: 'Simple Notification Service pub/sub topic.',
      style: { shape: 'rect', icon: '🔔', fill: C.snsFill, stroke: C.snsStroke, textColor: '#701a75', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    EventBridge: {
      label: 'EventBridge',
      description: 'Serverless event bus for routing events.',
      style: { shape: 'rect', icon: '⚡', fill: C.ebFill, stroke: C.ebStroke, textColor: '#581c87', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    KinesisStream: {
      label: 'Kinesis Stream',
      description: 'Real-time data streaming.',
      style: { shape: 'rect', icon: '〰', fill: C.kinesFill, stroke: C.kinesStroke, textColor: '#581c87', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Security & Management ──────────────────────────────────────────────
    IAMRole: {
      label: 'IAM Role',
      description: 'AWS Identity and Access Management role.',
      style: { shape: 'rect', icon: '🔑', fill: C.iamFill, stroke: C.iamStroke, textColor: '#881337', strokeWidth: 1.5, strokeDash: '4,2', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    CloudWatch: {
      label: 'CloudWatch',
      description: 'AWS monitoring and observability service.',
      style: { shape: 'rect', icon: '📊', fill: C.cwFill, stroke: C.cwStroke, textColor: '#334155', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
  },

  linkTypes: {
    Traffic: {
      label: 'Traffic',
      description: 'HTTP/HTTPS request traffic between resources.',
      style: { stroke: '#1d4ed8', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'filled', labelBg: '#eff6ff' },
      rules: { allowedFrom: ALL_NODES, allowedTo: ALL_NODES },
    },
    Triggers: {
      label: 'Triggers',
      description: 'An event or schedule triggers another resource.',
      style: { stroke: '#c2410c', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'filled', labelBg: '#fff7ed' },
      rules: { allowedFrom: ALL_NODES, allowedTo: ALL_NODES },
    },
    Stores: {
      label: 'Stores / Reads',
      description: 'A resource reads from or writes to a store.',
      style: { stroke: '#15803d', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'open', labelBg: '#f0fdf4' },
      rules: { allowedFrom: ALL_NODES, allowedTo: ALL_NODES },
    },
    Manages: {
      label: 'Manages (IAM)',
      description: 'An IAM role or policy grants access to a resource.',
      style: { stroke: '#be123c', strokeWidth: 1.5, strokeDash: '5,3', markerEnd: 'open', labelBg: '#fff1f2' },
      rules: { allowedFrom: ALL_NODES, allowedTo: ALL_NODES },
    },
    Replicates: {
      label: 'Replicates',
      description: 'Data replication between stores.',
      style: { stroke: '#7c3aed', strokeWidth: 1.5, strokeDash: '6,3', markerEnd: 'open', labelBg: '#f5f3ff' },
      rules: { allowedFrom: ALL_NODES, allowedTo: ALL_NODES },
    },
  },

  // Only services that make sense at the canvas root (not VPC-resident resources)
  canvasRules: {
    rootCanContain: [
      'AWSAccount', 'Region', 'VPC',
      'CloudFront', 'Route53', 'APIGateway',
      'S3Bucket', 'EFS',
      'DynamoDBTable', 'LambdaFunction',
      'SQSQueue', 'SNSTopic', 'EventBridge', 'KinesisStream',
      'IAMRole', 'CloudWatch',
    ],
    gridSize: 8,
  },
};
