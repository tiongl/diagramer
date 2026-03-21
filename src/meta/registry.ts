import type { MetaModel, NodeData, EdgeData } from '../types';
import { bpmnMeta } from './bpmn';
import { flowchartMeta } from './flowchart';
import { umlClassMeta } from './uml-class';
import { networkMeta } from './network';
import { awsMeta } from './aws';

export interface DiagramTypeConfig {
  id: string;
  label: string;
  icon: string;
  description: string;
  meta: MetaModel;
  sample: () => { nodes: Record<string, NodeData>; edges: Record<string, EdgeData>; nextId: number };
}

// ── Sample generators ──────────────────────────────────────────────────────

function bpmnSample() {
  const nodes: Record<string, NodeData> = {};
  const edges: Record<string, EdgeData> = {};
  function n(id: string, type: string, x: number, y: number, label = '', parentId: string | null = null, w?: number, h?: number) {
    const b = bpmnMeta.nodeTypes[type].behavior;
    nodes[id] = { id, type, label, x, y, w: w ?? b.defaultW, h: h ?? b.defaultH, parentId };
  }
  function e(id: string, type: string, src: string, tgt: string, label = '') {
    edges[id] = { id, type, label, sourceId: src, targetId: tgt };
  }
  n('sys1', 'System', 40, 40, 'Order Management', null, 820, 440);
  n('proc1', 'Process', 70, 105, 'Order Fulfillment', 'sys1', 500, 310);
  n('proc2', 'Process', 600, 105, 'Billing', 'sys1', 215, 200);
  n('s1', 'StartEvent', 100, 230, '', 'proc1');
  n('t1', 'Task', 185, 222, 'Validate Order', 'proc1');
  n('d1', 'Decision', 340, 224, 'In Stock?', 'proc1');
  n('t2', 'Task', 445, 180, 'Ship Order', 'proc1');
  n('t3', 'Task', 445, 278, 'Back Order', 'proc1');
  n('e1', 'EndEvent', 355, 340, '', 'proc1');
  n('inv1', 'Task', 620, 130, 'Create Invoice', 'proc2');
  n('ds1', 'DataStore', 100, 408, 'Orders DB', 'sys1');
  n('ext1', 'ExternalEntity', 700, 408, 'Customer', 'sys1');
  e('f1', 'SequenceFlow', 's1', 't1');
  e('f2', 'SequenceFlow', 't1', 'd1');
  e('f3', 'SequenceFlow', 'd1', 't2', 'Yes');
  e('f4', 'SequenceFlow', 'd1', 't3', 'No');
  e('f5', 'SequenceFlow', 't2', 'e1');
  e('f6', 'SequenceFlow', 't3', 'e1');
  e('d1e', 'DataFlow', 't1', 'ds1');
  e('d2e', 'DataFlow', 't2', 'inv1');
  e('m1', 'MessageFlow', 'inv1', 'ext1', 'Invoice');
  return { nodes, edges, nextId: 30 };
}

function flowchartSample() {
  const nodes: Record<string, NodeData> = {};
  const edges: Record<string, EdgeData> = {};
  function n(id: string, type: string, x: number, y: number, label = '') {
    const b = flowchartMeta.nodeTypes[type].behavior;
    nodes[id] = { id, type, label, x, y, w: b.defaultW, h: b.defaultH, parentId: null };
  }
  function e(id: string, src: string, tgt: string, label = '') {
    edges[id] = { id, type: 'Flow', label, sourceId: src, targetId: tgt };
  }
  n('s1', 'StartEnd', 240, 40, 'Start');
  n('p1', 'Process', 206, 140, 'Enter credentials');
  n('d1', 'Decision', 220, 240, 'Valid?');
  n('p2', 'Process', 80, 360, 'Show error');
  n('io1', 'IO', 360, 360, 'Log attempt');
  n('p3', 'Process', 206, 480, 'Load dashboard');
  n('s2', 'StartEnd', 240, 580, 'End');
  e('f1', 's1', 'p1');
  e('f2', 'p1', 'd1');
  e('f3', 'd1', 'p3', 'Yes');
  e('f4', 'd1', 'p2', 'No');
  edges['f5'] = { id: 'f5', type: 'DashedFlow', label: '', sourceId: 'p2', targetId: 'io1' };
  e('f6', 'p3', 's2');
  return { nodes, edges, nextId: 20 };
}

function umlClassSample() {
  const nodes: Record<string, NodeData> = {};
  const edges: Record<string, EdgeData> = {};
  function n(id: string, type: string, x: number, y: number, label = '', parentId: string | null = null, w?: number, h?: number) {
    const b = umlClassMeta.nodeTypes[type].behavior;
    nodes[id] = { id, type, label, x, y, w: w ?? b.defaultW, h: h ?? b.defaultH, parentId };
  }
  function e(id: string, type: string, src: string, tgt: string, label = '') {
    edges[id] = { id, type, label, sourceId: src, targetId: tgt };
  }
  n('pkg1', 'Package', 30, 30, 'com.example.animals', null, 600, 420);
  n('iSerializable', 'Interface', 320, 70, '«interface»\nSerializable', 'pkg1');
  n('cAnimal', 'AbstractClass', 80, 160, '«abstract»\nAnimal', 'pkg1', 180, 100);
  n('cDog', 'Class', 80, 330, 'Dog', 'pkg1', 160, 80);
  n('cCat', 'Class', 300, 330, 'Cat', 'pkg1', 160, 80);
  n('cShelter', 'Class', 430, 160, 'AnimalShelter', 'pkg1', 160, 80);
  n('eBreed', 'Enumeration', 30, 500, '«enum»\nBreed', null);
  e('inh1', 'Inheritance', 'cDog', 'cAnimal', '');
  e('inh2', 'Inheritance', 'cCat', 'cAnimal', '');
  e('real1', 'Realization', 'cAnimal', 'iSerializable', '');
  e('comp1', 'Composition', 'cShelter', 'cAnimal', '1..*');
  e('dep1', 'Dependency', 'cDog', 'eBreed', '');
  return { nodes, edges, nextId: 20 };
}

function networkSample() {
  const nodes: Record<string, NodeData> = {};
  const edges: Record<string, EdgeData> = {};
  function n(id: string, type: string, x: number, y: number, label = '', parentId: string | null = null) {
    const b = networkMeta.nodeTypes[type].behavior;
    nodes[id] = { id, type, label, x, y, w: b.defaultW, h: b.defaultH, parentId };
  }
  function e(id: string, type: string, src: string, tgt: string, label = '') {
    edges[id] = { id, type, label, sourceId: src, targetId: tgt };
  }
  n('dmz', 'Zone', 30, 30, 'DMZ', null);
  n('internal', 'Zone', 30, 320, 'Internal Network', null);
  nodes['dmz'] = { ...nodes['dmz'], w: 620, h: 230 };
  nodes['internal'] = { ...nodes['internal'], w: 620, h: 240 };

  n('fw1', 'Firewall', 50, 100, 'Perimeter FW', 'dmz');
  n('router1', 'Router', 220, 100, 'Edge Router', 'dmz');
  n('web1', 'Server', 390, 80, 'Web Server', 'dmz');
  n('web2', 'Server', 390, 170, 'API Server', 'dmz');
  n('sw1', 'Switch', 180, 385, 'Core Switch', 'internal');
  n('db1', 'Database', 50, 435, 'Primary DB', 'internal');
  n('db2', 'Database', 170, 435, 'Replica DB', 'internal');
  n('app1', 'Server', 360, 400, 'App Server', 'internal');
  n('client1', 'Client', 490, 400, 'Client A', 'internal');
  e('c1', 'Connection', 'fw1', 'router1');
  e('c2', 'DirectedLink', 'router1', 'web1');
  e('c3', 'DirectedLink', 'router1', 'web2');
  e('c4', 'DirectedLink', 'web1', 'sw1');
  e('c5', 'DirectedLink', 'web2', 'sw1');
  e('c6', 'Connection', 'sw1', 'db1');
  e('c7', 'Connection', 'db1', 'db2', 'Replication');
  e('c8', 'DirectedLink', 'sw1', 'app1');
  e('c9', 'Connection', 'app1', 'client1');
  e('vpn1', 'VPN', 'fw1', 'sw1', 'VPN');
  return { nodes, edges, nextId: 30 };
}

// ── Registry ──────────────────────────────────────────────────────────────

function awsSample() {
  const nodes: Record<string, NodeData> = {};
  const edges: Record<string, EdgeData> = {};

  function n(
    id: string, type: string, x: number, y: number,
    label = '', parentId: string | null = null, w?: number, h?: number,
  ) {
    const b = awsMeta.nodeTypes[type].behavior;
    nodes[id] = { id, type, label, x, y, w: w ?? b.defaultW, h: h ?? b.defaultH, parentId };
  }
  function e(id: string, type: string, src: string, tgt: string, label = '') {
    edges[id] = { id, type, label, sourceId: src, targetId: tgt };
  }

  // ── Containers ────────────────────────────────────────────────────────
  n('acct',   'AWSAccount', 20,  20,  'My AWS Account',   null,       1160, 820);
  n('region', 'Region',     50,  70,  'us-east-1',        'acct',     1100, 740);
  n('vpc',    'VPC',        310, 110, 'app-vpc (10.0/16)', 'region',   750,  610);

  // Public subnet
  n('pub',    'Subnet',     340, 160, 'Public Subnet',    'vpc',      700,  140);
  // Private app subnet
  n('prv',    'Subnet',     340, 330, 'Private – App',    'vpc',      340,  200);
  // Private data subnet
  n('data',   'Subnet',     710, 330, 'Private – Data',   'vpc',      320,  200);
  // Private messaging subnet
  n('msg',    'Subnet',     340, 560, 'Private – Messaging', 'vpc',   690,  130);

  // ── Public-subnet resources ────────────────────────────────────────────
  n('igw',  'InternetGateway', 360, 200, 'Internet GW',    'pub');
  n('nat',  'NATGateway',      520, 200, 'NAT Gateway',    'pub');
  n('alb',  'LoadBalancer',    680, 200, 'ALB',            'pub');

  // ── App-tier resources ─────────────────────────────────────────────────
  n('ec2a', 'EC2Instance',    360, 380, 'App Server A',   'prv');
  n('ec2b', 'EC2Instance',    520, 380, 'App Server B',   'prv');
  n('lmb',  'LambdaFunction', 400, 460, 'Worker Lambda',  'prv');

  // ── Data-tier resources ────────────────────────────────────────────────
  n('rds',   'RDSInstance',   730, 370, 'RDS MySQL',      'data');
  n('cache', 'ElastiCache',   870, 370, 'Redis Cache',    'data');

  // ── Messaging resources ────────────────────────────────────────────────
  n('sqs',  'SQSQueue',       360, 600, 'Job Queue',      'msg');
  n('sns',  'SNSTopic',       510, 600, 'Alerts Topic',   'msg');
  n('eb',   'EventBridge',    660, 600, 'Event Bus',      'msg');

  // ── Regional resources (outside VPC) ──────────────────────────────────
  n('cf',     'CloudFront',    70,  160, 'CDN',            'region');
  n('r53',    'Route53',       70,  280, 'Route 53',       'region');
  n('s3',     'S3Bucket',      70,  390, 'Static Assets',  'region');
  n('dynamo', 'DynamoDBTable', 70,  470, 'Sessions Table', 'region');  // DynamoDB is regional, not VPC-resident
  n('cw',     'CloudWatch',    70,  560, 'CloudWatch',     'region');
  n('iam',    'IAMRole',       70,  640, 'App Role',       'region');

  // ── Edges ──────────────────────────────────────────────────────────────
  e('e1',  'Traffic',   'r53',   'cf',    'DNS');
  e('e2',  'Traffic',   'cf',    'alb',   'HTTPS');
  e('e3',  'Traffic',   'cf',    's3',    'Static');
  e('e4',  'Traffic',   'igw',   'alb');
  e('e5',  'Traffic',   'alb',   'ec2a');
  e('e6',  'Traffic',   'alb',   'ec2b');
  e('e7',  'Stores',    'ec2a',  'rds',   'SQL');
  e('e8',  'Stores',    'ec2b',  'rds',   'SQL');
  e('e9',  'Stores',    'ec2a',  'cache', 'Cache');
  e('e10', 'Triggers',  'ec2a',  'sqs',   'Enqueue');
  e('e11', 'Triggers',  'sqs',   'lmb',   'Consume');
  e('e12', 'Stores',    'lmb',   'dynamo','Write');
  e('e13', 'Triggers',  'eb',    'sns',   'Notify');
  e('e14', 'Triggers',  'ec2b',  'eb',    'Emit event');
  e('e15', 'Manages',   'iam',   'ec2a');
  e('e16', 'Manages',   'iam',   'lmb');
  e('e17', 'Traffic',   'nat',   'igw',   'Outbound');
  e('e18', 'Replicates','rds',   's3',    'Snapshot');  // RDS → S3 automated backup/export
  e('e19', 'Stores',    'ec2a',  'cw',    'Metrics');   // compute pushes metrics to CloudWatch

  return { nodes, edges, nextId: 50 };
}

export const DIAGRAM_REGISTRY: DiagramTypeConfig[] = [
  { id: 'bpmn',      label: 'BPMN',        icon: '⚙',  description: 'Business process flows',         meta: bpmnMeta,      sample: bpmnSample },
  { id: 'flowchart', label: 'Flowchart',   icon: '◈',  description: 'General-purpose flowcharts',     meta: flowchartMeta,  sample: flowchartSample },
  { id: 'uml-class', label: 'UML Class',   icon: 'Ⓒ',  description: 'Object-oriented class diagrams', meta: umlClassMeta,   sample: umlClassSample },
  { id: 'network',   label: 'Network',     icon: '🌐',  description: 'IT infrastructure topology',     meta: networkMeta,    sample: networkSample },
  { id: 'aws',       label: 'AWS Infra',   icon: '☁',  description: 'AWS CloudFormation resources',   meta: awsMeta,        sample: awsSample },
];

// Module-level current meta — updated by setActiveMeta()
let _active: MetaModel = bpmnMeta;

export function setActiveMeta(meta: MetaModel) { _active = meta; }

/**
 * Proxy-based META: all existing code that reads META.nodeTypes, META.linkTypes, etc.
 * automatically gets the currently-active meta model without any import changes.
 */
export const META: MetaModel = new Proxy({} as MetaModel, {
  get(_target, key: string) { return (_active as any)[key]; },
});
